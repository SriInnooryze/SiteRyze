"use client";

import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Eye, Globe, LayoutTemplate, PenLine, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { api } from "@/lib/api";
import { siteUrl } from "@/lib/media";
import { SiteThumb } from "./SiteThumb";

export interface SiteSummary {
  id: string;
  name: string;
  subdomain: string;
  layoutKey: string;
  theme: { primary: string; accent: string; corners: string };
  draftVersionId: string | null;
  publishedVersionId: string | null;
  updatedAt: string;
}

export const useSites = () => useQuery({ queryKey: ["sites"], queryFn: async () => (await api.get<SiteSummary[]>("/sites")).data });

export const siteState = (s: SiteSummary) => (!s.publishedVersionId ? "draft" : s.publishedVersionId !== s.draftVersionId ? "changed" : "live");

/** Website cards with edit, preview, settings and live-site buttons. */
export function SitesGrid({ sites, loading, onCreate }: { sites?: SiteSummary[]; loading?: boolean; onCreate: () => void }) {
  if (loading)
    return (
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card h-72 animate-pulse bg-slate-100" />
        ))}
      </div>
    );

  if (sites?.length === 0)
    return (
      <div className="card flex flex-col items-center px-6 py-14 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <LayoutTemplate className="h-6 w-6" />
        </span>
        <h3 className="mt-4 text-lg font-extrabold">No websites yet</h3>
        <p className="mt-1 max-w-sm text-sm text-slate-600">Start from a layout made for your industry. It takes less than a minute.</p>
        <button className="btn mt-5" onClick={onCreate}>
          <Plus className="h-4 w-4" /> Create your first website
        </button>
      </div>
    );

  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {sites?.map((s) => {
        const state = siteState(s);
        const live = state !== "draft";
        return (
          <article key={s.id} className="card group flex flex-col p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg">
            <Link href={`/sites/${s.id}`} aria-label={`Edit ${s.name}`}>
              <SiteThumb theme={s.theme} title={s.name} />
            </Link>
            <div className="mt-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate font-bold">{s.name}</h3>
                {live ? (
                  <a href={siteUrl(s.subdomain)} target="_blank" rel="noreferrer" className="flex items-center gap-1 truncate text-xs text-brand-700 hover:underline">
                    <Globe className="h-3 w-3" /> {s.subdomain}.siteryze.com
                  </a>
                ) : (
                  <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                    <Globe className="h-3 w-3" /> {s.subdomain}.siteryze.com
                  </p>
                )}
              </div>
              {state === "live" ? <span className="badge-live">Live</span> : state === "changed" ? <span className="badge-warn">Unpublished edits</span> : <span className="badge-draft">Draft</span>}
            </div>
            <p className="mt-1 text-xs text-slate-500">Edited {new Date(s.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</p>
            <div className="mt-4 flex gap-2">
              <Link href={`/sites/${s.id}`} className="btn flex-1 py-2">
                <PenLine className="h-4 w-4" /> Edit
              </Link>
              <Link href={`/preview/${s.id}`} className="btn-outline py-2" aria-label="Preview" title="Preview">
                <Eye className="h-4 w-4" />
              </Link>
              <Link href={`/sites/${s.id}/settings`} className="btn-outline py-2" aria-label="Site settings" title="Site settings">
                <Settings className="h-4 w-4" />
              </Link>
              {live && (
                <a href={siteUrl(s.subdomain)} target="_blank" rel="noreferrer" className="btn-outline py-2" aria-label="View live site" title="View live site">
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
