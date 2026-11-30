// Local Postgres without Docker: `pnpm --filter @doomarket/api dev:db` (data in apps/api/.pgdata)
import EmbeddedPostgres from "embedded-postgres";
const pg = new EmbeddedPostgres({ databaseDir: ".pgdata", user: "doomarket", password: "doomarket", port: 5432, persistent: true });
import { existsSync } from "node:fs";
if (!existsSync(".pgdata")) await pg.initialise();
await pg.start();
try { await pg.createDatabase("doomarket"); } catch {}
console.log("Postgres ready: postgresql://doomarket:doomarket@localhost:5432/doomarket");
process.on("SIGINT", async () => { await pg.stop(); process.exit(0); });
