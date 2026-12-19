import { draftReplySchema, rewriteReplySchema, type DraftReply, type DraftRequest, type RewriteReply, type RewriteRequest } from "@siteryze/shared";
import { env } from "../config/env";

/**
 * Connector to the SiteRyze AI service (services/ai). Only this API calls it,
 * with a shared key; the browser never does. Until AI_SERVICE_URL and
 * AI_SERVICE_KEY are set, AI drafts return 501.
 */
export interface AiClient {
  draft(request: DraftRequest): Promise<DraftReply>;
  /** Edit by chat: new wording for one section's fields. */
  rewrite(request: RewriteRequest): Promise<RewriteReply>;
  /** True if the service answers its health check within a couple of seconds. */
  isOnline(): Promise<boolean>;
}

/** The service could not be reached at all (not running, wrong address, timed out). */
export class AiOfflineError extends Error {}

/**
 * The service answered with an error and an owner-facing reason (FastAPI's `detail`),
 * e.g. "The AI writer's free daily limit is used up". Those reasons are fixed texts
 * written in services/ai, so they are safe to show.
 */
export class AiServiceError extends Error {
  constructor(
    public status: number,
    public reason: string,
  ) {
    super(`AI service returned ${status}: ${reason}`);
  }
}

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
    // The reply is checked like any outside input before we use a word of it.
    return draftReplySchema.parse(await this.post("/v1/draft", request, 90_000));
  }

  async rewrite(request: RewriteRequest) {
    return rewriteReplySchema.parse(await this.post("/v1/rewrite", request, 60_000));
  }

  private async post(path: string, body: unknown, timeoutMs: number): Promise<unknown> {
    let res: Response;
    try {
      res = await fetch(new URL(path, this.baseUrl), {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Service-Key": this.key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      // A timeout means it is running but slow; anything else (connection refused,
      // unknown host) means nothing reached the service.
      if (err instanceof Error && err.name === "TimeoutError") throw err;
      throw new AiOfflineError(`AI service at ${this.baseUrl} is not reachable`, { cause: err });
    }
    if (!res.ok) {
      const detail = await res.json().then((b: { detail?: unknown }) => b?.detail, () => undefined);
      // Only short plain-text reasons; validation errors (lists) stay generic.
      // 401 = AI_SERVICE_KEY differs between the two services: a setup fault, not the owner's.
      if (res.status !== 401 && typeof detail === "string" && detail.length <= 300) throw new AiServiceError(res.status, detail);
      throw new Error(`AI service returned ${res.status}`);
    }
    return res.json();
  }
}

let client: AiClient | null = env.AI_SERVICE_URL && env.AI_SERVICE_KEY ? new HttpAiClient(env.AI_SERVICE_URL, env.AI_SERVICE_KEY) : null;

export const getAiClient = () => client;

/** Tests swap in a fake client here. */
export function setAiClient(next: AiClient | null) {
  client = next;
}
