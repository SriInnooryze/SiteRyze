import type { SiteContent } from "@siteryze/shared";

export interface SiteDetail {
  site: { id: string; name: string; subdomain: string; theme: Record<string, string>; draftVersionId: string | null; publishedVersionId: string | null };
  draft: { id: string; content: SiteContent; createdAt: string } | null;
}
