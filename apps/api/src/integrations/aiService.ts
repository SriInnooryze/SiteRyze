import { draftReplySchema, type DraftReply, type DraftRequest } from "@siteryze/shared";
import { env } from "../config/env";

/**
 * Connector to the SiteRyze AI service (services/ai). Only this API calls it,
 * with a shared key; the browser never does. Until AI_SERVICE_URL and
 * AI_SERVICE_KEY are set, AI drafts return 501.
 */
export interface AiClient {
  draft(request: DraftRequest): Promise<DraftReply>;
}

class HttpAiClient implements AiClient {
  constructor(
    private baseUrl: string,
    private key: string,
  ) {}

  async draft(request: DraftRequest) {
    const res = await fetch(new URL("/v1/draft", this.baseUrl), {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Service-Key": this.key },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(90_000),
    });
    if (!res.ok) throw new Error(`AI service returned ${res.status}`);
    // The reply is checked like any outside input before we use a word of it.
    return draftReplySchema.parse(await res.json());
  }
}

let client: AiClient | null = env.AI_SERVICE_URL && env.AI_SERVICE_KEY ? new HttpAiClient(env.AI_SERVICE_URL, env.AI_SERVICE_KEY) : null;

export const getAiClient = () => client;

/** Tests swap in a fake client here. */
export function setAiClient(next: AiClient | null) {
  client = next;
}
