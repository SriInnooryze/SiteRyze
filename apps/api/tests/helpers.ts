import request from "supertest";
import type { createApp } from "../src/app";

/** Publishes the current draft the way the editor does: review it, then approve exactly that version. */
export async function approveAndPublish(app: ReturnType<typeof createApp>, siteId: string, token: string) {
  const own = await request(app).get(`/api/sites/${siteId}`).set({ Authorization: `Bearer ${token}` });
  const draft = own.body.draft ?? {};
  return request(app)
    .post(`/api/sites/${siteId}/publish`)
    .set({ Authorization: `Bearer ${token}` })
    .send({ versionId: draft.id ?? "none", savedAt: draft.savedAt ?? new Date().toISOString(), approved: true });
}
