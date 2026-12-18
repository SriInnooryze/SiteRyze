import { describe, expect, it } from "vitest";
import { SupabaseStorage } from "../src/storage";

type Call = { url: string; init: RequestInit };

function fakeFetch(responses: Array<{ status: number; body?: BodyInit }>) {
  const calls: Call[] = [];
  const fn = (async (url: string | URL | Request, init: RequestInit = {}) => {
    calls.push({ url: String(url), init });
    const r = responses.shift() ?? { status: 200 };
    return new Response(r.body ?? null, { status: r.status });
  }) as typeof fetch;
  return { fn, calls };
}

const URL_ = "https://abc.supabase.co/";
const KEY = "service-key";

describe("Supabase photo storage", () => {
  it("uploads, reads and deletes through the private bucket with the service key", async () => {
    const photo = Buffer.from([0xff, 0xd8, 0xff, 0x01, 0x02]);
    const { fn, calls } = fakeFetch([{ status: 200 }, { status: 200, body: new Uint8Array(photo) }, { status: 200 }]);
    const s = new SupabaseStorage(URL_, KEY, "media", fn);

    await s.save("biz1/a.jpg", photo);
    expect(await s.read("biz1/a.jpg")).toEqual(photo);
    await s.remove("biz1/a.jpg");

    expect(calls[0].url).toBe("https://abc.supabase.co/storage/v1/object/media/biz1/a.jpg");
    expect(calls[0].init.method).toBe("POST");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
    expect((calls[0].init.headers as Record<string, string>)["x-upsert"]).toBe("true");
    expect(calls[1].url).toBe("https://abc.supabase.co/storage/v1/object/media/biz1/a.jpg");
    expect(calls[2].init.method).toBe("DELETE");
    expect(JSON.parse(String(calls[2].init.body))).toEqual({ prefixes: ["biz1/a.jpg"] });
  });

  it("reports failed uploads and downloads, and treats deleting a missing file as done", async () => {
    const { fn } = fakeFetch([{ status: 403 }, { status: 404 }, { status: 404 }]);
    const s = new SupabaseStorage(URL_, KEY, "media", fn);
    await expect(s.save("biz1/a.jpg", Buffer.from("x"))).rejects.toThrow(/upload failed \(403\)/);
    await expect(s.read("biz1/a.jpg")).rejects.toThrow(/download failed \(404\)/);
    await expect(s.remove("biz1/a.jpg")).resolves.toBeUndefined();
  });

  it("refuses keys that could reach outside the business folder", async () => {
    const { fn, calls } = fakeFetch([]);
    const s = new SupabaseStorage(URL_, KEY, "media", fn);
    for (const bad of ["../other/a.jpg", "biz1/../../a.jpg", "biz1/a b.jpg", "biz1/a.jpg?x=1"]) {
      await expect(s.read(bad)).rejects.toThrow(/Invalid storage key/);
    }
    expect(calls).toHaveLength(0);
  });
});
