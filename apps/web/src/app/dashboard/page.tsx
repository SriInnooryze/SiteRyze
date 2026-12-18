"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, CheckCircle2, Globe, Image as ImageIcon, Inbox, MailWarning, PenLine, Plus, Rocket, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useEnquiryCounts } from "@/components/AppShell";
import { NewSiteDialog } from "@/components/dashboard/NewSiteDialog";
import { SitesGrid, siteState, useSites } from "@/components/dashboard/SitesGrid";
import { AppShell } from "@/components/RequireAuth";
import { api } from "@/lib/api";
import { useAuth } from "@/store/auth";

export default function DashboardPage() {
  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

/** Card colours, matching LeadRyze's metric cards. */
const TONES = {
  teal: { tile: "bg-brand-50 text-brand-700", line: "bg-brand-500" },
  indigo: { tile: "bg-indigo-50 text-indigo-500", line: "bg-indigo-400" },
  violet: { tile: "bg-violet-50 text-violet-500", line: "bg-violet-400" },
  green: { tile: "bg-emerald-50 text-emerald-600", line: "bg-emerald-500" },
} as const;

function Metric({ title, hint, value, icon: Icon, tone, href, footer }: { title: string; hint: string; value: number | string; icon: LucideIcon; tone: keyof typeof TONES; href: string; footer: string }) {
  const t = TONES[tone];
  return (
    <Link href={href} className="card group relative flex flex-col overflow-hidden p-6 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg">
      <span className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-slate-50" aria-hidden />
      <div className="relative flex items-start gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${t.tile}`}>
          <Icon className="h-5 w-5" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold uppercase tracking-[0.08em] text-slate-700">{title}</p>
          <p className="mt-0.5 text-[13px] text-slate-500">{hint}</p>
        </div>
      </div>
      <div className="relative mt-auto flex items-end justify-between gap-4 pt-6">
        <p className="font-display text-4xl font-extrabold tracking-tight text-ink">{value}</p>
        <span className={`mb-2 h-0.5 w-24 rounded-full ${t.line}`} aria-hidden />
      </div>
      <div className="relative mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-[13px]">
        <span className="min-w-0 truncate text-slate-500">{footer}</span>
        <span className="flex shrink-0 items-center gap-1 font-semibold text-brand-700 group-hover:underline">
          View <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}

function Dashboard() {
  const { user, business } = useAuth();
  const sites = useSites();
  const enquiries = useEnquiryCounts();
  const brand = useQuery({ queryKey: ["business"], queryFn: async () => (await api.get<{ logoMediaId: string | null }>("/business")).data });
  const [creating, setCreating] = useState(false);
  const firstName = user?.name.split(" ")[0];

  const list = sites.data ?? [];
  const liveCount = list.filter((s) => siteState(s) !== "draft").length;
  const unread = enquiries.data?.unreadCount ?? 0;
  const total = enquiries.data?.items.length ?? 0;

  type Todo = { key: string; icon: LucideIcon; tone: string; text: string; action: string; href: string };
  const todos: Todo[] = [];
  if (unread) todos.push({ key: "unread", icon: MailWarning, tone: "bg-rose-50 text-rose-600", text: `${unread} enquir${unread === 1 ? "y is" : "ies are"} waiting for a reply`, action: "Open inbox", href: "/enquiries" });
  for (const s of list) {
    const st = siteState(s);
    if (st === "draft") todos.push({ key: s.id, icon: Rocket, tone: "bg-amber-50 text-amber-600", text: `${s.name} isn't live yet. Check it and publish when it's ready.`, action: "Open editor", href: `/sites/${s.id}` });
    if (st === "changed") todos.push({ key: s.id, icon: PenLine, tone: "bg-amber-50 text-amber-600", text: `${s.name} has edits that aren't live yet.`, action: "Review & publish", href: `/sites/${s.id}` });
  }
  if (brand.data && !brand.data.logoMediaId) todos.push({ key: "logo", icon: ImageIcon, tone: "bg-brand-50 text-brand-700", text: "Add your logo so it shows on every website.", action: "Add logo", href: "/brand" });

  return (
    <div className="space-y-10">
      {/* Greeting */}
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
              {greeting()}
              {firstName && (
                <>
                  , <span className="text-brand-600">{firstName}</span>
                </>
              )}
            </h1>
            {business && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {business.name}
              </span>
            )}
          </div>
          <p className="mt-2 text-slate-500">Your websites and enquiries at a glance</p>
        </div>
        <button onClick={() => setCreating(true)} className="btn shrink-0 self-start whitespace-nowrap px-5 py-3 sm:self-auto">
          <Plus className="h-4 w-4" /> New website
        </button>
      </section>

      {/* Metrics */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">
            Websites &amp; enquiries <span className="ml-1 font-medium normal-case tracking-normal text-slate-500">(all time)</span>
          </p>
          <p className="hidden text-sm text-slate-500 sm:block">Click a card to open it</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Metric title="Live sites" hint="Published on SiteRyze" value={sites.isLoading ? "–" : liveCount} icon={Globe} tone="teal" href="/websites" footer="Visible to customers" />
          <Metric title="Drafts" hint="Not published yet" value={sites.isLoading ? "–" : list.length - liveCount} icon={PenLine} tone="indigo" href="/websites" footer="Only you can see these" />
          <Metric title="Enquiries" hint="From your website forms" value={enquiries.isLoading ? "–" : total} icon={Inbox} tone="violet" href="/enquiries" footer="All messages received" />
          <Metric title="Unread" hint="Waiting for a reply" value={enquiries.isLoading ? "–" : unread} icon={MailWarning} tone="green" href="/enquiries" footer="Reply by email" />
        </div>
      </section>

      {/* Attention */}
      <section className="card p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
              <AlertTriangle className="h-5 w-5" strokeWidth={1.8} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold">Needs your attention</h2>
              <p className="text-[13px] text-slate-500">Things to do so your websites keep working for you</p>
            </div>
          </div>
          {todos.length > 0 && <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-bold text-rose-600">{todos.length} to do</span>}
        </div>
        {sites.isLoading ? (
          <div className="mt-5 h-16 animate-pulse rounded-xl bg-slate-100" />
        ) : todos.length === 0 ? (
          <p className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" /> All caught up. Your sites are live and every enquiry has been read.
          </p>
        ) : (
          <ul className="mt-5 divide-y divide-slate-100">
            {todos.map(({ key, icon: Icon, tone, text, action, href }) => (
              <li key={key} className="flex items-center gap-4 py-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <p className="min-w-0 flex-1 text-sm text-slate-700">{text}</p>
                <Link href={href} className="btn-outline btn-sm shrink-0">
                  {action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recent websites */}
      <section>
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="text-xl font-extrabold">Recent websites</h2>
            <p className="text-sm text-slate-500">The sites you edited last</p>
          </div>
          {list.length > 3 && (
            <Link href="/websites" className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
        <SitesGrid sites={[...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3)} loading={sites.isLoading} onCreate={() => setCreating(true)} />
      </section>

      {creating && <NewSiteDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
