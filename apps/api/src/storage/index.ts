import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env";

/**
 * Where uploaded photos live, chosen by STORAGE_DRIVER:
 * - "local": a folder on this server (UPLOAD_DIR). Fine on a laptop or a server with a lasting disk.
 * - "supabase": a private Supabase Storage bucket. Use it on hosts whose disk is wiped on restart
 *   (Render's free plan, for example). Files are still served only through the API.
 */
export interface StorageDriver {
  save(key: string, data: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

class LocalStorage implements StorageDriver {
  private root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private resolve(key: string) {
    const full = path.resolve(this.root, key);
    if (!full.startsWith(this.root + path.sep)) throw new Error("Invalid storage key");
    return full;
  }

  async save(key: string, data: Buffer) {
    const full = this.resolve(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
  }

  read(key: string) {
    return fs.readFile(this.resolve(key));
  }

  async remove(key: string) {
    await fs.rm(this.resolve(key), { force: true });
  }
}

/** Supabase Storage over its REST API, with the server-only service key. The bucket stays private. */
export class SupabaseStorage implements StorageDriver {
  constructor(
    private url: string,
    private key: string,
    private bucket: string,
    private fetchFn: typeof fetch = fetch,
  ) {}

  private object(key: string) {
    if (!/^[A-Za-z0-9/_.-]+$/.test(key) || key.includes("..")) throw new Error("Invalid storage key");
    return `${this.url.replace(/\/$/, "")}/storage/v1/object/${encodeURIComponent(this.bucket)}/${key}`;
  }

  private headers(extra: Record<string, string> = {}) {
    return { Authorization: `Bearer ${this.key}`, apikey: this.key, ...extra };
  }

  async save(key: string, data: Buffer) {
    const res = await this.fetchFn(this.object(key), {
      method: "POST",
      headers: this.headers({ "Content-Type": "application/octet-stream", "x-upsert": "true" }),
      body: new Uint8Array(data),
    });
    if (!res.ok) throw new Error(`Supabase upload failed (${res.status})`);
  }

  async read(key: string) {
    const res = await this.fetchFn(this.object(key), { headers: this.headers() });
    if (!res.ok) throw new Error(`Supabase download failed (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  }

  async remove(key: string) {
    const res = await this.fetchFn(`${this.url.replace(/\/$/, "")}/storage/v1/object/${encodeURIComponent(this.bucket)}`, {
      method: "DELETE",
      headers: this.headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ prefixes: [key] }),
    });
    // Already gone is fine: removing is idempotent, like the local driver.
    if (!res.ok && res.status !== 404) throw new Error(`Supabase delete failed (${res.status})`);
  }
}

function createStorage(): StorageDriver {
  if (env.STORAGE_DRIVER === "supabase") {
    return new SupabaseStorage(env.SUPABASE_URL!, env.SUPABASE_SERVICE_KEY!, env.SUPABASE_BUCKET);
  }
  return new LocalStorage(env.UPLOAD_DIR);
}

export const storage: StorageDriver = createStorage();
