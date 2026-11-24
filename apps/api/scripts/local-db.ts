/**
 * Runs a real PostgreSQL on port 5433 without installing Postgres or Docker.
 * Data lives in apps/api/.pgdata. Keep this terminal open while you work.
 */
import { existsSync } from "node:fs";
import net from "node:net";
import EmbeddedPostgres from "embedded-postgres";
import { createUtf8Database, databaseEncodings, dropDatabase } from "./db-tools";

const PORT = 5433;
const DATABASES = ["siteryze", "siteryze_test"];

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

/** Creates missing databases as UTF-8 and warns about older non-UTF-8 ones. */
async function ensureDatabases() {
  const encodings = await databaseEncodings();
  for (const db of DATABASES) {
    if (!encodings[db]) {
      await createUtf8Database(db);
    } else if (encodings[db] !== "UTF8") {
      if (db === "siteryze_test") {
        // Wiped on every test run anyway, so just recreate it.
        await dropDatabase(db);
        await createUtf8Database(db);
        console.log(`Recreated ${db} as UTF-8.`);
      } else {
        console.warn(
          `\n⚠  Database "${db}" uses ${encodings[db]}, which cannot store symbols like ₹ or non-English text.\n` +
            `   Stop the API, then run:  npm run db:convert-utf8\n` +
            `   It copies your data into a UTF-8 database and keeps the old one as a backup.\n`,
        );
      }
    }
  }
}

// Ends by returning, not process.exit(): embedded-postgres warns on process.exit.
async function main() {
  if (await portInUse(PORT)) {
    await ensureDatabases();
    console.log(`Postgres is already running on localhost:${PORT}. Nothing to do: you can start the API.`);
    return;
  }

  const pg = new EmbeddedPostgres({
    databaseDir: "./.pgdata",
    user: "siteryze",
    password: "siteryze",
    port: PORT,
    persistent: true,
    // UTF-8 for new installs; Windows would otherwise default to WIN1252.
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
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

  await ensureDatabases();
  console.log(`Postgres running on localhost:${PORT} (databases: ${DATABASES.join(", ")}). Ctrl+C to stop.`);

  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

await main();
