import { env } from "../config/env";

/**
 * Connector to LeadRyze CRM branding (Settings -> Branding -> Company logo).
 *
 * TO CONFIRM WITH SUGANTH: LeadRyze serves logos through its backend, but the
 * endpoint and auth for another product to fetch them are not documented yet.
 * The path below is a placeholder set in LEADRYZE_LOGO_PATH. Until
 * LEADRYZE_API_URL and LEADRYZE_API_KEY are set, the import returns 501.
 */
export interface CrmBrandingClient {
  /** Returns the tenant's logo bytes, or null if the tenant has no logo. */
  fetchLogo(crmTenantId: string): Promise<{ data: Buffer; filename: string } | null>;
}

class HttpLeadRyzeClient implements CrmBrandingClient {
  constructor(
    private baseUrl: string,
    private apiKey: string,
    private logoPath: string,
  ) {}

  async fetchLogo(crmTenantId: string) {
    const url = new URL(this.logoPath.replace(":tenantId", encodeURIComponent(crmTenantId)), this.baseUrl);
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`LeadRyze returned ${res.status}`);

    const maxBytes = env.MAX_UPLOAD_MB * 1024 * 1024;
    const length = Number(res.headers.get("content-length") ?? 0);
    if (length > maxBytes) throw new Error("LeadRyze logo is too large");
    const data = Buffer.from(await res.arrayBuffer());
    if (data.length > maxBytes) throw new Error("LeadRyze logo is too large");
    return { data, filename: "leadryze-logo" };
  }
}

let client: CrmBrandingClient | null =
  env.LEADRYZE_API_URL && env.LEADRYZE_API_KEY
    ? new HttpLeadRyzeClient(env.LEADRYZE_API_URL, env.LEADRYZE_API_KEY, env.LEADRYZE_LOGO_PATH)
    : null;

export const getCrmClient = () => client;

/** Tests swap in a fake client here. */
export function setCrmClient(next: CrmBrandingClient | null) {
  client = next;
}
