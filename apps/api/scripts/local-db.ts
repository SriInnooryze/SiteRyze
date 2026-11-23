/**
 * Runs a real PostgreSQL on port 5433 without installing Postgres or Docker.
 * Data lives in apps/api/.pgdata. Keep this terminal open while you work.
 */
import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

const pg = new EmbeddedPostgres({
  databaseDir: "./.pgdata",
  user: "siteryze",
  password: "siteryze",
  port: 5433,
  persistent: true,
});

if (!existsSync("./.pgdata/PG_VERSION")) await pg.initialise();
await pg.start();
for (const db of ["siteryze", "siteryze_test"]) {
  try {
    await pg.createDatabase(db);
  } catch {
    // already exists
  }
}
console.log("Postgres running on localhost:5433 (databases: siteryze, siteryze_test). Ctrl+C to stop.");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
