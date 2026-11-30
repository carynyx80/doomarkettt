import EmbeddedPostgres from "embedded-postgres";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Spins up a throwaway Postgres for the whole test run (no Docker needed). */
export default async function setup() {
  if (process.env.TEST_DATABASE_URL) {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    execSync("npx prisma db push --skip-generate --force-reset", { stdio: "ignore", env: process.env });
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), "darkbid-pg-"));
  const port = 54000 + Math.floor(Math.random() * 1000);
  const pg = new EmbeddedPostgres({ databaseDir: dir, user: "darkbid", password: "darkbid", port, persistent: false, onLog: () => {} });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("darkbid_test");
  process.env.DATABASE_URL = `postgresql://darkbid:darkbid@localhost:${port}/darkbid_test`;
  execSync("npx prisma db push --skip-generate", { stdio: "ignore", env: process.env });
  return async () => {
    await pg.stop();
    rmSync(dir, { recursive: true, force: true });
  };
}
