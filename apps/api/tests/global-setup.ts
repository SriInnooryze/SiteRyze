import { execSync } from "node:child_process";
import { config } from "dotenv";

/** Resets the TEST database (siteryze_test) and seeds layouts before the suite runs. */
export default function setup() {
  const env = { ...process.env, ...(config({ path: ".env.test" }).parsed ?? {}) };
  if (!env.DATABASE_URL?.includes("_test")) {
    throw new Error("Refusing to reset a database whose name does not end in _test");
  }
  execSync("npx prisma db push --force-reset --skip-generate", { env, stdio: "inherit" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "inherit" });
}
