// Local Postgres without Docker: `pnpm --filter @darkbid/api dev:db` (data in apps/api/.pgdata)
import EmbeddedPostgres from "embedded-postgres";
const pg = new EmbeddedPostgres({ databaseDir: ".pgdata", user: "darkbid", password: "darkbid", port: 5432, persistent: true });
import { existsSync } from "node:fs";
if (!existsSync(".pgdata")) await pg.initialise();
await pg.start();
try { await pg.createDatabase("darkbid"); } catch {}
console.log("Postgres ready: postgresql://darkbid:darkbid@localhost:5432/darkbid");
process.on("SIGINT", async () => { await pg.stop(); process.exit(0); });
