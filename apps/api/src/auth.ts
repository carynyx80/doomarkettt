import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { parseSiweMessage, validateSiweMessage } from "viem/siwe";
import { verifyMessage, type Hex } from "viem";
import { randomBytes } from "node:crypto";
import { siweVerifyBody } from "@doomarket/shared";
import type { User } from "@prisma/client";
import { HttpError, type Ctx } from "./ctx.js";
import { fundPaper, getOrCreateUser } from "./services/users.js";

declare module "fastify" {
  interface FastifyRequest {
    account?: User;
  }
}
declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; addr: string; typ?: "session" | "ws" };
    user: { sub: string; addr: string; typ?: "session" | "ws" };
  }
}

export const SESSION_COOKIE = "doomarket_session";

export async function loadUser(ctx: Ctx, req: FastifyRequest): Promise<User | null> {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return null;
  try {
    const p = req.server.jwt.verify<{ sub: string; addr: string; typ?: string }>(token);
    if (p.typ && p.typ !== "session") return null;
    return await ctx.db.user.findUnique({ where: { id: p.sub } });
  } catch {
    return null;
  }
}

export const requireUser = (ctx: Ctx) => async (req: FastifyRequest, _reply: FastifyReply) => {
  const u = await loadUser(ctx, req);
  if (!u) throw new HttpError(401, "Sign in required", "UNAUTHENTICATED");
  req.account = u;
};

export const requireAdmin = (ctx: Ctx) => async (req: FastifyRequest, reply: FastifyReply) => {
  await requireUser(ctx)(req, reply);
  if (!ctx.env.adminWallets.has(req.account!.address)) throw new HttpError(403, "Admin only", "FORBIDDEN");
};

export function authRoutes(app: FastifyInstance, ctx: Ctx) {
  // WEB_ORIGIN may list several origins (comma-separated); SIWE must match one of them.
  const domains = ctx.env.WEB_ORIGIN.split(",").map((o) => new URL(o.trim()).host);
  const domainFor = (req: FastifyRequest) => {
    const origin = req.headers.origin ?? req.headers.referer;
    try {
      const host = origin ? new URL(origin).host : null;
      if (host && domains.includes(host)) return host;
    } catch {
      /* fall through */
    }
    return domains[0]!;
  };

  app.get("/auth/nonce", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (req) => {
    const nonce = randomBytes(16).toString("hex");
    await ctx.db.authNonce.create({ data: { nonce, expiresAt: new Date(Date.now() + 10 * 60_000) } });
    await ctx.db.authNonce.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return { nonce, domain: domainFor(req), chainId: ctx.env.CHAIN_ID };
  });

  app.post("/auth/verify", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req, reply) => {
    const body = siweVerifyBody.parse(req.body);
    const msg = parseSiweMessage(body.message);
    if (!msg.address || !msg.nonce) throw new HttpError(400, "malformed SIWE message");
    const valid = !!msg.domain && domains.includes(msg.domain) && validateSiweMessage({ message: msg, domain: msg.domain, time: new Date() });
    if (!valid || msg.chainId !== ctx.env.CHAIN_ID) throw new HttpError(401, "SIWE message invalid for this domain/chain", "BAD_SIWE");
    const nonceRow = await ctx.db.authNonce.deleteMany({ where: { nonce: msg.nonce, expiresAt: { gt: new Date() } } });
    if (nonceRow.count !== 1) throw new HttpError(401, "nonce expired or reused", "BAD_NONCE");
    const ok = await verifyMessage({ address: msg.address, message: body.message, signature: body.signature as Hex }).catch(() => false);
    let verified = ok;
    if (!ok && ctx.chain) {
      // smart-contract wallets (EIP-1271/6492)
      verified = await ctx.chain.publicClient.verifyMessage({ address: msg.address, message: body.message, signature: body.signature as Hex }).catch(() => false);
    }
    if (!verified) throw new HttpError(401, "bad signature", "BAD_SIGNATURE");

    const user = await getOrCreateUser(ctx.db, msg.address, ctx.env);
    if (ctx.env.MODE === "paper") await ctx.db.$transaction((tx) => fundPaper(tx, user));
    const token = app.jwt.sign({ sub: user.id, addr: user.address, typ: "session" }, { expiresIn: "7d" });
    reply.setCookie(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: ctx.env.COOKIE_SECURE || ctx.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 86400,
    });
    return { address: user.address, isAdmin: ctx.env.adminWallets.has(user.address) };
  });

  app.post("/auth/logout", async (_req, reply) => {
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });

  /** Short-lived token for authenticating the private websocket channel. */
  app.get("/auth/ws-token", { preHandler: requireUser(ctx) }, async (req) => ({
    token: app.jwt.sign({ sub: req.account!.id, addr: req.account!.address, typ: "ws" }, { expiresIn: "2m" }),
  }));
}
