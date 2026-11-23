import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../config/env";

/**
 * Storage is behind this interface because the storage decision is still open.
 * Today: local disk. Later: an S3-compatible driver with the same three methods.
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

export const storage: StorageDriver = new LocalStorage(env.UPLOAD_DIR);
