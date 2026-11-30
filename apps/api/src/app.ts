import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import websocket from "@fastify/websocket";
import { ZodError } from "zod";
import { pino } from "pino";
import { PrismaClient } from "@prisma/client";
import type { Env } from "./env.js";
import { Hub } from "./hub.js";
import { createQueue } from "./queue.js";
import { PriceFeed } from "./price.js";
import { createChain } from "./chain/clients.js";
import { TxSender } from "./chain/sender.js";
import { HttpError, type Ctx } from "./ctx.js";
import { authRoutes, SESSION_COOKIE } from "./auth.js";
import { publicRoutes } from "./routes/public.js";
import { privateRoutes } from "./routes/private.js";
import { adminRoutes } from "./routes/admin.js";
import { uploadRoutes } from "./routes/uploads.js";
import { wsRoutes } from "./ws.js";
import { GraduationWorker } from "./services/graduation.js";

/** Secrets are redacted from every log line. */
export const REDACT = ["req.headers.cookie", "req.headers.authorization", "*.privateKey", "*.COMPANY_WALLET_PRIVATE_KEY", "*.JWT_SECRET", "*.signature", "*.STORAGE_SECRET"];

export async function buildApp(env: Env, overrides: Partial<Ctx> = {}) {
  const log = pino({ level: env.NODE_ENV === "test" ? "silent" : "info", redact: { paths: REDACT, censor: "[redacted]" } });
  const app = Fastify({ loggerInstance: log, trustProxy: true, bodyLimit: 256 * 1024 }) as unknown as FastifyInstance;
  const chain = env.MODE === "live" || overrides.chain ? (overrides.chain ?? createChain(env)) : undefined;
  const ctx: Ctx = {
    env,
    db: overrides.db ?? new PrismaClient(),
    hub: overrides.hub ?? new Hub(),
    queue: overrides.queue ?? createQueue(env.REDIS_URL),
    price: overrides.price ?? new PriceFeed(env.HYPE_USD_OVERRIDE),
    log,
    chain,
    sender: overrides.sender ?? (chain?.wallet ? new TxSender(chain) : undefined),
  };
  const graduation = new GraduationWorker(ctx);
  ctx.kickGraduation = graduation.kick;

  await app.register(helmet, { contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: "cross-origin" } });
  await app.register(cors, { origin: env.WEB_ORIGIN.split(","), credentials: true, methods: ["GET", "POST", "PATCH", "OPTIONS"] });
  await app.register(cookie);
  await app.register(jwt, { secret: env.JWT_SECRET, cookie: { cookieName: SESSION_COOKIE, signed: false } });
  await app.register(rateLimit, { max: 300, timeWindow: "1 minute", ...(env.REDIS_URL ? { redis: new (await import("ioredis")).Redis(env.REDIS_URL) } : {}) });
  await app.register(multipart);
  await app.register(websocket);

  app.setErrorHandler((err: FastifyError | HttpError | ZodError, req, reply) => {
    if (err instanceof ZodError) return reply.status(400).send({ error: "VALIDATION", message: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
    if (err instanceof HttpError) return reply.status(err.statusCode).send({ error: err.code, message: err.message });
    const status = (err as FastifyError).statusCode ?? 500;
    if (status >= 500) req.log.error({ err }, "unhandled");
    return reply.status(status).send({ error: status === 429 ? "RATE_LIMIT" : "ERROR", message: status >= 500 ? "Internal error" : err.message });
  });

  authRoutes(app, ctx);
  publicRoutes(app, ctx);
  privateRoutes(app, ctx);
  adminRoutes(app, ctx, { retryGraduation: (id) => graduation.run(id) });
  uploadRoutes(app, ctx);
  wsRoutes(app, ctx);

  app.addHook("onClose", async () => {
    graduation.stop();
    await ctx.queue.close();
    if (!overrides.db) await ctx.db.$disconnect();
  });

  return { app, ctx, graduation };
}
