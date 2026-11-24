import pg from "pg";

/** Connection to the local Postgres started by `npm run db:local`. */
export const LOCAL = { host: "localhost", port: 5433, user: "siteryze", password: "siteryze" };

export async function withClient<T>(database: string, fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ ...LOCAL, database });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** Map of database name -> encoding, e.g. { siteryze: "UTF8" }. */
export async function databaseEncodings(): Promise<Record<string, string>> {
  return withClient("postgres", async (c) => {
    const res = await c.query<{ datname: string; enc: string }>("SELECT datname, pg_encoding_to_char(encoding) AS enc FROM pg_database WHERE NOT datistemplate");
    return Object.fromEntries(res.rows.map((r) => [r.datname, r.enc]));
  });
}

/**
 * UTF-8 so any language or symbol (₹, Tamil, Hindi, emoji) can be stored.
 * template0 + C locale works whatever the server's own default encoding is.
 */
export async function createUtf8Database(name: string) {
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error(`Bad database name: ${name}`);
  await withClient("postgres", (c) => c.query(`CREATE DATABASE "${name}" TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'`));
}

export async function dropDatabase(name: string) {
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error(`Bad database name: ${name}`);
  await withClient("postgres", async (c) => {
    await c.query("SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()", [name]);
    await c.query(`DROP DATABASE IF EXISTS "${name}"`);
  });
}
