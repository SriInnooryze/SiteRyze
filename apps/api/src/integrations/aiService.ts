import { draftReplySchema, type DraftReply, type DraftRequest } from "@siteryze/shared";
import { env } from "../config/env";

/**
 * Connector to the SiteRyze AI service (services/ai). Only this API calls it,
 * with a shared key; the browser never does. Until AI_SERVICE_URL and
 * AI_SERVICE_KEY are set, AI drafts return 501.
 */
export interface AiClient {
  draft(request: DraftRequest): Promise<DraftReply>;
  /** True if the service answers its health check within a couple of seconds. */
  isOnline(): Promise<boolean>;
}

/** The service could not be reached at all (not running, wrong address, timed out). */
export class AiOfflineError extends Error {}

class HttpAiClient implements AiClient {
  constructor(
    private baseUrl: string,
    private key: string,
  ) {}

  async isOnline() {
    try {
      const res = await fetch(new URL("/health", this.baseUrl), { signal: AbortSignal.timeout(2_000) });
      return res.ok;
    } catch {
      return false;
    }
  }

  async draft(request: DraftRequest) {
    let res: Response;
    try {
      res = await fetch(new URL("/v1/draft", this.baseUrl), {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Service-Key": this.key },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(90_000),
      });
    } catch (err) {
      // A timeout means it is running but slow; anything else (connection refused,
      // unknown host) means nothing reached the service.
      if (err instanceof Error && err.name === "TimeoutError") throw err;
      throw new AiOfflineError(`AI service at ${this.baseUrl} is not reachable`, { cause: err });
    }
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
