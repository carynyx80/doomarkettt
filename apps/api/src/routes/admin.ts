import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { adminSettingsBody } from "@doomarket/shared";
import { big, liabilities } from "../ledger.js";
import type { Ctx } from "../ctx.js";
import { requireAdmin } from "../auth.js";
import { getSettings, updateSettings } from "../settings.js";
import { approveWithdrawal, rejectWithdrawal } from "../services/withdrawals.js";
import { reconcile } from "../services/reconcile.js";

export function adminRoutes(app: FastifyInstance, ctx: Ctx, opts: { retryGraduation: (tokenId: string) => Promise<void> }) {
  const admin = { preHandler: requireAdmin(ctx) };

  app.get("/admin/overview", admin, async () => {
    const s = await getSettings(ctx.db, ctx.env);
    const onchain = ctx.chain ? await ctx.chain.publicClient.getBalance({ address: ctx.chain.company }).catch(() => null) : null;
    const [fees, review, grads, users, tokens] = await Promise.all([
      ctx.db.ledgerAccount.findMany({ where: { kind: "PLATFORM_FEES" } }),
      ctx.db.withdrawal.findMany({ where: { status: "REVIEW" }, orderBy: { createdAt: "asc" }, include: { user: { select: { address: true } } } }),
      ctx.db.graduation.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { token: { select: { name: true, ticker: true } } } }),
      ctx.db.user.count(),
      ctx.db.token.findMany({ orderBy: { createdAt: "desc" }, take: 100, select: { id: true, name: true, ticker: true, hidden: true, status: true, createdAt: true } }),
    ]);
    return {
      mode: ctx.env.MODE,
      settings: s,
      companyWallet: ctx.env.COMPANY_WALLET_ADDRESS,
      companyBalanceHype: onchain?.toString() ?? null,
      liabilitiesHype: (await liabilities(ctx.db, "HYPE")).toString(),
      platformFees: fees.map((f) => ({ asset: f.asset, amount: big(f.balance).toString() })),
      reviewQueue: review.map((w) => ({ id: w.id, address: w.user.address, asset: w.asset, amount: big(w.amount).toString(), destination: w.destination, at: w.createdAt.toISOString() })),
      graduations: grads.map((g) => ({ tokenId: g.tokenId, name: g.token.name, ticker: g.token.ticker, step: g.step, attempts: g.attempts, lastError: g.lastError, tokenAddress: g.tokenAddress, pairAddress: g.pairAddress, txs: { deploy: g.deployTx, approve: g.approveTx, liquidity: g.liquidityTx, burnLp: g.burnLpTx, burnUnsold: g.burnUnsoldTx } })),
      users,
      tokens,
    };
  });

  app.patch("/admin/settings", admin, async (req) => updateSettings(ctx.db, ctx.env, adminSettingsBody.parse(req.body)));

  app.post("/admin/withdrawals/:id/approve", admin, async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    await approveWithdrawal(ctx, id);
    return { ok: true };
  });
  app.post("/admin/withdrawals/:id/reject", admin, async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { reason } = z.object({ reason: z.string().max(200).optional() }).parse(req.body ?? {});
    await rejectWithdrawal(ctx, id, reason);
    return { ok: true };
  });
  app.post("/admin/tokens/:id/hide", admin, async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params);
    const { hidden } = z.object({ hidden: z.boolean() }).parse(req.body);
    await ctx.db.token.update({ where: { id }, data: { hidden } });
    return { ok: true };
  });
  app.post("/admin/graduations/:tokenId/retry", admin, async (req) => {
    const { tokenId } = z.object({ tokenId: z.string() }).parse(req.params);
    await ctx.db.graduation.update({ where: { tokenId }, data: { attempts: 0, lastError: null } });
    await opts.retryGraduation(tokenId).catch(() => undefined);
    const g = await ctx.db.graduation.findUniqueOrThrow({ where: { tokenId } });
    return { step: g.step, lastError: g.lastError };
  });
  app.post("/admin/reconcile", admin, async () => reconcile(ctx));
}
