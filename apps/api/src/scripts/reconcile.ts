import { loadEnv } from "../env.js";
import { buildApp } from "../app.js";
import { reconcile } from "../services/reconcile.js";

const { app, ctx } = await buildApp(loadEnv());
const r = await reconcile(ctx);
console.log(JSON.stringify(r, null, 2));
await app.close();
process.exit(r.ok ? 0 : 1);
