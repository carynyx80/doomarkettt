import { loadEnv } from "./env.js";
import { buildApp } from "./app.js";
import { liveModeGuard } from "./live-guard.js";
import { DepositWatcher } from "./chain/watcher.js";
import { WithdrawalWorker } from "./services/withdrawals.js";
import { reconcile } from "./services/reconcile.js";
import { broadcastTick } from "./services/trading.js";

const env = loadEnv();
const { app, ctx, graduation } = await buildApp(env);
await liveModeGuard(ctx.db, env, ctx.log);
await app.listen({ port: env.PORT, host: env.HOST });
ctx.log.info({ mode: env.MODE, chainId: env.CHAIN_ID, company: env.COMPANY_WALLET_ADDRESS }, "DOOMARKET api up");

if (!env.DISABLE_WORKERS) {
  graduation.start();
  const withdrawals = new WithdrawalWorker(ctx);
  void withdrawals.start();
  if (env.MODE === "live" && ctx.chain) {
    const watcher = new DepositWatcher(ctx.db, ctx.chain, env, ctx.hub, ctx.log);
    void watcher.start();
  }
  // Stealth reveals: announce tokens whose liveAt just passed.
  let lastReveal = new Date();
  setInterval(async () => {
    const now = new Date();
    const revealed = await ctx.db.token.findMany({ where: { liveAt: { gt: lastReveal, lte: now }, hidden: false } });
    lastReveal = now;
    for (const t of revealed) await broadcastTick(ctx, t);
  }, 1000);
  // Reconciliation: every hour + nightly report (admin can run on demand).
  const runRecon = () => reconcile(ctx).catch((e) => ctx.log.error({ err: e }, "reconcile failed"));
  setTimeout(runRecon, 10_000);
  setInterval(runRecon, 60 * 60_000);
}

for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => void app.close().then(() => process.exit(0)));
