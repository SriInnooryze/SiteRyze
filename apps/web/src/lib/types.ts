import type { BusinessFacts, LogoStyle, SiteContent } from "@siteryze/shared";

export interface SiteDetail {
  site: {
    id: string;
    name: string;
    subdomain: string;
    theme: Record<string, string>;
    draftVersionId: string | null;
    publishedVersionId: string | null;
    /** Email the owner about new enquiries. */
    alertsEnabled: boolean;
    /** Null = the owners' sign-in emails. */
    alertEmail: string | null;
  };
  /** savedAt changes on every save; publishing sends it back to prove what was reviewed. */
  draft: { id: string; content: SiteContent; createdAt: string; savedAt: string } | null;
  logoMediaId: string | null;
  logoStyle: LogoStyle;
}

export interface BusinessInfo {
  id: string;
  name: string;
  type: "B2B" | "B2C";
  industry: string | null;
  logoMediaId: string | null;
  logoStyle: LogoStyle;
  /** Answers from the AI draft form, empty until first used. */
  facts: BusinessFacts;
  crmLinked: boolean;
  crmAvailable: boolean;
}

export interface AiStatus {
  /** AI drafts are set up on this server. */
  available: boolean;
  /** The AI writer answers right now. */
  online: boolean;
  draftsLeftToday: number;
  rewritesLeftToday: number;
  tokensLeftThisMonth: number;
}

export interface AiDraftResult {
  content: SiteContent;
  filled: number;
  skipped: { key: string; page: string; reason: string }[];
  /** True while the stand-in writer is used (no AI provider approved yet). */
  practice: boolean;
  draftsLeftToday: number;
}

export interface RewriteChange {
  key: string;
  label: string;
  before: string;
  after: string;
}

export interface AiRewriteResult {
  changes: RewriteChange[];
  skipped: { label: string; reason: string }[];
  /** From the AI, e.g. what practice mode cannot do. */
  note: string;
  practice: boolean;
  rewritesLeftToday: number;
}
