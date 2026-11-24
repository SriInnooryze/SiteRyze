/**
 * One-off: moves the local "siteryze" database to UTF-8 without losing data.
 *
 *   1. creates "siteryze_utf8" (UTF-8) and builds the tables with Prisma migrations
 *   2. copies every row across (Postgres converts the text on the way)
 *   3. renames: siteryze -> siteryze_win1252_backup, siteryze_utf8 -> siteryze
 *
 * The old database is kept as a backup. Stop the API first (it holds connections).
 */
import { execSync } from "node:child_process";
import { LOCAL, createUtf8Database, databaseEncodings, dropDatabase, withClient } from "./db-tools";

const SOURCE = "siteryze";
const TARGET = "siteryze_utf8";
const BACKUP = "siteryze_win1252_backup";

// Parents before children, so foreign keys are satisfied while copying.
const TABLES = ["Business", "User", "RefreshToken", "Layout", "Site", "SiteVersion", "Media", "Enquiry", "AiUsage"];

async function main() {
  const enc = await databaseEncodings();
  if (enc[SOURCE] === "UTF8") {
    console.log(`"${SOURCE}" is already UTF-8. Nothing to do.`);
    return;
  }
  if (enc[BACKUP]) throw new Error(`"${BACKUP}" already exists. Remove or rename it first.`);

  const active = await withClient("postgres", (c) =>
    c.query<{ n: string }>("SELECT count(*) AS n FROM pg_stat_activity WHERE datname = $1", [SOURCE]).then((r) => Number(r.rows[0].n)),
  );
  if (active > 0) throw new Error(`${active} connection(s) are open to "${SOURCE}". Stop the API (npm run dev:api) and Prisma Studio, then retry.`);

  console.log(`1/3 Creating ${TARGET} (UTF-8) and its tables…`);
  await dropDatabase(TARGET);
  await createUtf8Database(TARGET);
  const url = `postgresql://${LOCAL.user}:${LOCAL.password}@${LOCAL.host}:${LOCAL.port}/${TARGET}`;
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url }, stdio: "inherit" });

  console.log("2/3 Copying data…");
  await withClient(SOURCE, async (src) => {
    await src.query("SET client_encoding = 'UTF8'");
    await withClient(TARGET, async (dst) => {
      await dst.query("BEGIN");
      for (const table of TABLES) {
        const { rows, fields } = await src.query(`SELECT * FROM "${table}"`);
        const cols = fields.map((f) => `"${f.name}"`).join(", ");
        for (const row of rows) {
          const values = fields.map((f) => {
            const v = row[f.name];
            // JSON columns come back as objects; send them back as JSON text.
            return v !== null && typeof v === "object" && !(v instanceof Date) && !Buffer.isBuffer(v) ? JSON.stringify(v) : v;
          });
          const params = values.map((_, i) => `$${i + 1}`).join(", ");
          await dst.query(`INSERT INTO "${table}" (${cols}) VALUES (${params})`, values);
        }
        console.log(`   ${table}: ${rows.length}`);
      }
      await dst.query("COMMIT");
    });
  });

  console.log("3/3 Swapping databases…");
  await withClient("postgres", async (c) => {
    await c.query(`ALTER DATABASE "${SOURCE}" RENAME TO "${BACKUP}"`);
    await c.query(`ALTER DATABASE "${TARGET}" RENAME TO "${SOURCE}"`);
  });
  console.log(`Done. "${SOURCE}" is now UTF-8. The old copy is kept as "${BACKUP}".`);
}

main().catch((err) => {
  console.error(`\nConversion stopped: ${err instanceof Error ? err.message : err}\nYour original database was not changed.`);
  process.exitCode = 1;
});
