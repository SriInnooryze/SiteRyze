"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, EyeOff, Monitor, PenLine, Smartphone } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { FullPageSpinner, RequireAuth } from "@/components/RequireAuth";
import { SiteRenderer } from "@/components/site/SiteRenderer";
import { api, errorMessage } from "@/lib/api";
import type { SiteDetail } from "@/lib/types";

export default function PreviewPage() {
  return (
    <RequireAuth>
      <Preview />
    </RequireAuth>
  );
}

/** Private preview of the saved DRAFT, behind login. Uses the same renderer as the public site. */
function Preview() {
  const { siteId } = useParams<{ siteId: string }>();
  const [slug, setSlug] = useState("/");
  const [mobile, setMobile] = useState(false);
  const detail = useQuery({ queryKey: ["site", siteId], queryFn: async () => (await api.get<SiteDetail>(`/sites/${siteId}`)).data });

  if (detail.isLoading) return <FullPageSpinner label="Loading preview…" />;
  if (detail.error) return <p className="p-8 text-sm text-rose-600">{errorMessage(detail.error)}</p>;
  const data = detail.data;
  if (!data?.draft) return <p className="p-8 text-sm text-slate-500">This site has no draft yet.</p>;

  const site = (
    <SiteRenderer siteName={data.site.name} logoMediaId={data.logoMediaId} logoStyle={data.logoStyle} theme={data.site.theme} pages={data.draft.content.pages} currentSlug={slug} onNavigate={setSlug} mode="preview" />
  );

  return (
    <div className="min-h-screen bg-slate-100">
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur">
        <Link href="/dashboard" className="btn-ghost" aria-label="Back to websites">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <span className="badge-warn">
          <EyeOff className="h-3 w-3" /> Private preview: only you can see this
        </span>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1">
            <button onClick={() => setMobile(false)} aria-pressed={!mobile} className={`rounded-lg px-2.5 py-1.5 ${!mobile ? "bg-white shadow-sm" : "text-slate-500"}`} aria-label="Desktop view">
              <Monitor className="h-4 w-4" />
            </button>
            <button onClick={() => setMobile(true)} aria-pressed={mobile} className={`rounded-lg px-2.5 py-1.5 ${mobile ? "bg-white shadow-sm" : "text-slate-500"}`} aria-label="Mobile view">
              <Smartphone className="h-4 w-4" />
            </button>
          </div>
          <Link href={`/sites/${siteId}`} className="btn py-2">
            <PenLine className="h-4 w-4" /> Edit
          </Link>
        </div>
      </div>
      {mobile ? (
        <div className="py-8">
          <div className="mx-auto w-[400px] rounded-[2.5rem] border-[10px] border-ink bg-ink shadow-2xl">
            <div className="mx-auto mb-1 h-5 w-28 rounded-b-2xl bg-ink" />
            <div className="h-[760px] overflow-y-auto rounded-[1.75rem] bg-white">{site}</div>
          </div>
        </div>
      ) : (
        <div className="bg-white">{site}</div>
      )}
    </div>
  );
}
