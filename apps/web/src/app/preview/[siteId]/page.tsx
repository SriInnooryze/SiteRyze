"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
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

/** Private preview of the DRAFT, behind login. Uses the same renderer as the public site. */
function Preview() {
  const { siteId } = useParams<{ siteId: string }>();
  const [slug, setSlug] = useState("/");
  const [mobile, setMobile] = useState(false);
  const detail = useQuery({ queryKey: ["site", siteId], queryFn: async () => (await api.get<SiteDetail>(`/sites/${siteId}`)).data });

  if (detail.isLoading) return <p className="p-8 text-sm text-gray-500">Loading…</p>;
  if (detail.error) return <p className="p-8 text-sm text-red-600">{errorMessage(detail.error)}</p>;
  const data = detail.data;
  if (!data?.draft) return <p className="p-8 text-sm text-gray-500">This site has no draft yet.</p>;
  const pages = data.draft.content.pages;

  return (
    <div className="min-h-screen bg-gray-200">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-white px-4 py-2 text-sm">
        <Link href={`/sites/${siteId}`} className="underline">
          ← Back
        </Link>
        <span className="rounded bg-amber-100 px-2 text-amber-800">Draft preview: not public</span>
        <select value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded border px-2 py-1">
          {pages.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.title}
            </option>
          ))}
        </select>
        <button className="btn-outline py-1" onClick={() => setMobile((m) => !m)}>
          {mobile ? "Desktop view" : "Mobile view"}
        </button>
      </div>
      <div className={`mx-auto bg-white shadow ${mobile ? "my-6 w-[390px]" : "w-full"}`}>
        <SiteRenderer
          siteName={data.site.name}
          logoMediaId={data.logoMediaId}
          theme={data.site.theme}
          pages={pages}
          currentSlug={slug}
          onNavigate={setSlug}
          mode="preview"
        />
      </div>
    </div>
  );
}
