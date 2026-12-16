/**
 * Starts everything the demo needs on this laptop, in one terminal, and checks it is ready.
 *
 *   npm run demo:start             start what is not running yet, then check
 *   npm run demo:start -- --reset  also recreate the two demo businesses (clean start)
 *   npm run demo:check             only check what is already running
 *
 * Output of each part goes to .demo-logs/<part>.log. API output (including the enquiry
 * alert emails) is also shown here. Ctrl+C stops what this script started.
 */
import { spawn, spawnSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const CHECK_ONLY = args.has("--check");
const RESET = args.has("--reset");
const WIN = process.platform === "win32";
const logs = join(root, ".demo-logs");

const WEB = "http://localhost:3000";
const python = join(root, "services", "ai", ".venv", WIN ? "Scripts/python.exe" : "bin/python");

/**
 * The database is whatever apps/api/.env points at. Port 5433 is the built-in one this
 * script starts (npm run db:local); any other port is a PostgreSQL installed on this
 * laptop, which runs on its own (on Windows, as a service).
 */
function databasePort() {
  try {
    const url = readFileSync(join(root, "apps", "api", ".env"), "utf8").match(/^DATABASE_URL="?([^"\n]+)/m)?.[1];
    return Number(new URL(url).port || 5432);
  } catch {
    return 5433;
  }
}
const DB_PORT = databasePort();
const BUILT_IN_DB = DB_PORT === 5433;

const PARTS = [
  { name: "db", port: DB_PORT, cmd: "npm", args: ["run", "db:local"], wait: 90, external: !BUILT_IN_DB },
  {
    name: "ai",
    port: 8000,
    cmd: python,
    args: ["-m", "uvicorn", "app.main:app", "--app-dir", "services/ai", "--port", "8000"],
    optional: true,
    wait: 30,
  },
  { name: "api", port: 4000, cmd: "npm", args: ["run", "dev:api"], show: true, wait: 60 },
  { name: "web", port: 3000, cmd: "npm", args: ["run", "dev:web"], wait: 90 },
];

const started = [];
const problems = [];
const ok = (msg) => console.log(`  ✓ ${msg}`);
const bad = (msg, fix) => {
  console.log(`  ✗ ${msg}${fix ? `\n      → ${fix}` : ""}`);
  problems.push(msg);
};
const info = (msg) => console.log(`  • ${msg}`);

function portOpen(port) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host: "127.0.0.1" });
    s.once("connect", () => (s.destroy(), resolve(true)));
    s.once("error", () => resolve(false));
  });
}

async function waitForPort(port, seconds) {
  for (let i = 0; i < seconds * 2; i++) {
    if (await portOpen(port)) return true;
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function get(url, timeoutMs = 60000) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: "manual" });
    return { status: res.status, body: await res.text() };
  } catch {
    return { status: 0, body: "" };
  }
}

function start(part) {
  mkdirSync(logs, { recursive: true });
  const log = createWriteStream(join(logs, `${part.name}.log`), { flags: "w" });
  // npm is a .cmd file on Windows, so it needs a shell there.
  const child = spawn(part.cmd, part.args, { cwd: root, shell: WIN && part.cmd === "npm", env: process.env });
  const out = (chunk) => {
    log.write(chunk);
    if (part.show) for (const line of chunk.toString().split(/\r?\n/)) if (line.trim()) console.log(`  ${part.name} | ${line}`);
  };
  child.stdout.on("data", out);
  child.stderr.on("data", out);
  child.on("exit", (code) => {
    if (!stopping && part.up) console.log(`\n  ${part.name} stopped (exit ${code}). See .demo-logs/${part.name}.log`);
  });
  started.push(child);
  return child;
}

/** Waits for the part's port, then makes sure it is our process that is answering. */
async function waitForOwnStart(part, child) {
  const exited = new Promise((resolve) => child.once("exit", () => resolve("exited")));
  const opened = waitForPort(part.port, part.wait).then((up) => (up ? "open" : "timeout"));
  let result = await Promise.race([opened, exited]);
  // Give it a moment: a part that finds its port taken stops right after the port opens.
  if (result === "open") result = await Promise.race([new Promise((r) => setTimeout(() => r("open"), 3000)), exited]);
  if (result === "open") return true;
  bad(`${part.name} did not start`, `see .demo-logs/${part.name}.log`);
  return false;
}

// Only one copy at a time: two would race for the same ports.
const lockFile = join(logs, "demo-start.pid");
function takeLock() {
  if (existsSync(lockFile)) {
    const pid = Number(readFileSync(lockFile, "utf8"));
    try {
      process.kill(pid, 0);
      console.log(`\ndemo:start is already running in another window (process ${pid}).`);
      console.log("Use that window, or press Ctrl+C there first. To only check: npm run demo:check\n");
      process.exit(1);
    } catch {
      // Left over from a window that was closed; take it over.
    }
  }
  mkdirSync(logs, { recursive: true });
  writeFileSync(lockFile, String(process.pid));
  process.on("exit", () => {
    try {
      if (readFileSync(lockFile, "utf8") === String(process.pid)) rmSync(lockFile);
    } catch {}
  });
}

let stopping = false;
function stopAll() {
  if (stopping) return;
  stopping = true;
  console.log("\nStopping what this script started...");
  for (const child of started) {
    if (child.exitCode !== null) continue;
    // Kill the whole tree (npm -> node -> next/tsx), not just the npm wrapper.
    if (WIN) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else child.kill("SIGINT");
  }
  process.exit(0);
}

function run(label, npmArgs) {
  const res = spawnSync("npm", npmArgs, { cwd: root, shell: WIN, encoding: "utf8" });
  if (res.status === 0) {
    ok(label);
    return res.stdout;
  }
  bad(label, (res.stderr || res.stdout).trim().split(/\r?\n/).slice(-3).join(" "));
  return "";
}

/** Brings tables up to date (safe to repeat) before the API uses them, and resets if asked. */
function prepareDatabase() {
  run("database tables up to date", ["exec", "-w", "@siteryze/api", "--", "prisma", "migrate", "deploy"]);
  if (RESET) run("demo businesses recreated", ["run", "demo:reset"]);
}

async function main() {
  console.log(`\nSiteRyze demo ${CHECK_ONLY ? "check" : "start"}\n`);
  if (!CHECK_ONLY) takeLock();

  // 1. Start (or find) each part.
  for (const part of PARTS) {
    if (await portOpen(part.port)) {
      ok(`${part.name} already running on port ${part.port}`);
      if (part.name === "db" && !CHECK_ONLY) prepareDatabase();
      continue;
    }
    if (part.external) {
      bad(`PostgreSQL is not running on port ${part.port}`, "start it: Windows Services → postgresql-x64-19 → Start");
      continue;
    }
    if (CHECK_ONLY) {
      part.optional ? info(`${part.name} is not running (only needed for AI drafts)`) : bad(`${part.name} is not running`, "npm run demo:start");
      continue;
    }
    if (part.name === "ai" && !existsSync(python)) {
      info("AI service not set up (services/ai/.venv missing); AI drafts will say the writer is offline");
      continue;
    }
    info(`starting ${part.name}...`);
    const child = start(part);
    part.up = await waitForOwnStart(part, child);
    if (part.up) ok(`${part.name} started on port ${part.port}`);

    if (part.name === "db" && part.up) prepareDatabase();
  }
  if (CHECK_ONLY && RESET) info("--reset is ignored with --check");

  // 2. Check what the audience will see. These requests also make Next.js compile each page
  // now, so nothing is slow during the demo.
  console.log("\nChecks");
  const api = await get("http://localhost:4000/api/health");
  api.status === 200 ? ok("API answers") : bad("API does not answer", "see .demo-logs/api.log");

  const ai = await get("http://localhost:8000/health", 10000);
  if (ai.status === 200) {
    const h = JSON.parse(ai.body);
    h.practice ? ok("AI writer: practice mode (no AI cost; the editor says so)") : ok(`AI writer: ${h.provider} (real AI)`);
  } else info("AI writer is offline: 'Write a first draft' will say so; the ready-made sites still work");

  for (const [name, page] of [
    ["sign-in page", "/login"],
    ["Apex Hydraulics ready-made site", "/s/apex-hydraulics"],
    ["Apex Hydraulics products page", "/s/apex-hydraulics/products"],
    ["Pulse Fitness ready-made site", "/s/pulse-fitness"],
    ["Pulse Fitness about page", "/s/pulse-fitness/about"],
  ]) {
    const res = await get(WEB + page, 120000);
    if (res.status === 200) ok(`${name} loads`);
    else if (page.startsWith("/s/")) bad(`${name} is missing (${res.status || "no answer"})`, "npm run demo:start -- --reset");
    else bad(`${name} does not load (${res.status || "no answer"})`, "see .demo-logs/web.log");
  }

  for (const sub of ["apex-live", "pulse-live"]) {
    const res = await get(`${WEB}/s/${sub}`);
    res.status === 404 ? ok(`address "${sub}" is free for the live run`) : bad(`address "${sub}" is already taken`, "npm run demo:start -- --reset");
  }

  const loginFile = join(root, "apps", "api", ".demo-login.txt");
  existsSync(loginFile) ? ok("demo logins are in apps/api/.demo-login.txt") : bad("no demo logins file", "npm run demo:start -- --reset");

  const apiEnv = existsSync(join(root, "apps/api/.env")) ? readFileSync(join(root, "apps/api/.env"), "utf8") : "";
  /MAIL_DRIVER\s*=\s*"?smtp/.test(apiEnv)
    ? info("alert emails are really sent (MAIL_DRIVER=smtp)")
    : ok("alert emails are printed here in the API output, not sent");

  // 3. Summary.
  console.log(
    problems.length
      ? `\n${problems.length} problem${problems.length > 1 ? "s" : ""} to fix before the demo.`
      : `\nReady for the demo.\n  App:      ${WEB}\n  Apex:     http://apex-hydraulics.localhost:3000\n  Pulse:    http://pulse-fitness.localhost:3000`,
  );

  if (CHECK_ONLY || started.length === 0) {
    if (!CHECK_ONLY) console.log("\nEverything was already running; nothing to stop here.");
    process.exit(problems.length ? 1 : 0);
  }
  console.log("\nKeep this window open. Press Ctrl+C to stop.\n");
  process.on("SIGINT", stopAll);
  process.on("SIGTERM", stopAll);
}

main().catch((err) => {
  console.error(err);
  stopAll();
});
