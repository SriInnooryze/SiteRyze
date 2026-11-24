"use client";

import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Eye, Globe, PenLine, Plus, Settings, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { NewSiteDialog } from "@/components/dashboard/NewSiteDialog";
import { SiteThumb } from "@/components/dashboard/SiteThumb";
import { LogoCard } from "@/components/LogoCard";
import { AppShell } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { siteUrl } from "@/lib/media";
import { useAuth } from "@/store/auth";

interface SiteSummary {
  id: string;
  name: string;
  subdomain: string;
  layoutKey: string;
  theme: { primary: string; accent: string; corners: string };
  draftVersionId: string | null;
  publishedVersionId: string | null;
  updatedAt: string;
}

export default function DashboardPage() {
  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}

function Dashboard() {
  const user = useAuth((s) => s.user);
  const sites = useQuery({ queryKey: ["sites"], queryFn: async () => (await api.get<SiteSummary[]>("/sites")).data });
  const [creating, setCreating] = useState(false);
  const firstName = user?.name.split(" ")[0];

  return (
    <div className="space-y-10">
      {/* Greeting */}
      <section className="brand-gradient relative overflow-hidden rounded-3xl p-8 text-white shadow-glow sm:p-10">
        <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/15 blur-2xl" />
        <div className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-brand-900/30 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-white/80">Welcome back{firstName ? `, ${firstName}` : ""}</p>
            <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">Let's build something people remember.</h1>
            <p className="mt-2 max-w-lg text-white/85">Create a site from a layout, make it yours in the editor, and publish when it's ready.</p>
          </div>
          <button onClick={() => setCreating(true)} className="inline-flex items-center gap-2 self-start rounded-xl bg-white px-5 py-3 text-sm font-bold text-brand-700 shadow-lg transition hover:bg-brand-50 active:scale-[.98] sm:self-auto">
            <Plus className="h-4 w-4" /> New website
          </button>
        </div>
      </section>

      {/* Sites */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-xl font-extrabold">Your websites</h2>
            <p className="text-sm text-slate-500">{sites.data ? `${sites.data.length} site${sites.data.length === 1 ? "" : "s"}` : " "}</p>
          </div>
        </div>

        {sites.isLoading && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card h-72 animate-pulse bg-slate-100" />
            ))}
          </div>
        )}

        {sites.data?.length === 0 && (
          <div className="card flex flex-col items-center px-6 py-14 text-center">
            <span className="brand-gradient flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-glow">
              <Sparkles className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-lg font-extrabold">No websites yet</h3>
            <p className="mt-1 max-w-sm text-sm text-slate-600">Start from a layout made for your industry. It takes less than a minute.</p>
            <button className="btn mt-5" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" /> Create your first website
            </button>
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {sites.data?.map((s) => {
            const live = Boolean(s.publishedVersionId);
            const changed = live && s.publishedVersionId !== s.draftVersionId;
            return (
              <article key={s.id} className="card group flex flex-col p-4 transition hover:-translate-y-0.5 hover:shadow-glow">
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
                  {live ? <span className={changed ? "badge-warn" : "badge-live"}>{changed ? "Unpublished edits" : "Live"}</span> : <span className="badge-draft">Draft</span>}
                </div>
                <p className="mt-1 text-xs text-slate-400">Edited {new Date(s.updatedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</p>
                <div className="mt-4 flex gap-2">
                  <Link href={`/sites/${s.id}`} className="btn flex-1 py-2">
                    <PenLine className="h-4 w-4" /> Edit
                  </Link>
                  <Link href={`/preview/${s.id}`} className="btn-outline py-2" aria-label="Preview">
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
      </section>

      {/* Brand */}
      <section>
        <h2 className="mb-4 text-xl font-extrabold">Brand</h2>
        <LogoCard />
      </section>

      {creating && <NewSiteDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
