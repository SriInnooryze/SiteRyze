/**
 * Runs a real PostgreSQL on port 5433 without installing Postgres or Docker.
 * Data lives in apps/api/.pgdata. Keep this terminal open while you work.
 */
import { existsSync } from "node:fs";
import net from "node:net";
import EmbeddedPostgres from "embedded-postgres";

const PORT = 5433;

/** True if something already accepts connections on the port. */
function portInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: "127.0.0.1" });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

// Ends by returning, not process.exit(): embedded-postgres warns on process.exit.
async function main() {
  if (await portInUse(PORT)) {
    console.log(`Postgres is already running on localhost:${PORT}. Nothing to do: you can start the API.`);
    return;
  }

  const pg = new EmbeddedPostgres({
    databaseDir: "./.pgdata",
    user: "siteryze",
    password: "siteryze",
    port: PORT,
    persistent: true,
  });

  try {
    if (!existsSync("./.pgdata/PG_VERSION")) await pg.initialise();
    await pg.start();
  } catch {
    console.error(
      [
        "",
        "Could not start Postgres.",
        "If another copy is still shutting down, wait a few seconds and run `npm run db:local` again.",
        "If it keeps failing, close all terminals running db:local, then delete apps/api/.pgdata/postmaster.pid and retry.",
      ].join("\n"),
    );
    process.exitCode = 1;
    return;
  }

  for (const db of ["siteryze", "siteryze_test"]) {
    try {
      await pg.createDatabase(db);
    } catch {
      // already exists
    }
  }
  console.log(`Postgres running on localhost:${PORT} (databases: siteryze, siteryze_test). Ctrl+C to stop.`);

  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

await main();
