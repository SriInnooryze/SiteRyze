"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Bell, BellOff, Copy, ExternalLink, Globe, Loader2, PowerOff, Rocket, Save, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AddressInput } from "@/components/AddressInput";
import { AppShell } from "@/components/RequireAuth";
import { confirmDialog, toast } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import { siteUrl } from "@/lib/media";
import type { SiteDetail } from "@/lib/types";
import { useAuth } from "@/store/auth";

export default function SiteSettingsPage() {
  return (
    <AppShell>
      <SiteSettings />
    </AppShell>
  );
}

function SiteSettings() {
  const { id } = useParams<{ id: string }>();
  const detail = useQuery({ queryKey: ["site", id], queryFn: async () => (await api.get<SiteDetail>(`/sites/${id}`)).data });

  if (detail.isLoading) return <div className="card h-96 animate-pulse bg-slate-100" />;
  if (detail.error || !detail.data) return <p className="text-sm text-rose-600">{errorMessage(detail.error)}</p>;
  const { site } = detail.data;
  const live = Boolean(site.publishedVersionId);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href={`/sites/${site.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Back to editor
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold">Site settings</h1>
        <p className="text-slate-600">{site.name}</p>
      </div>

      <General siteId={site.id} name={site.name} subdomain={site.subdomain} live={live} />
      <Publishing siteId={site.id} subdomain={site.subdomain} live={live} hasDraft={Boolean(site.draftVersionId)} upToDate={site.publishedVersionId === site.draftVersionId} />
      <EnquiryAlerts siteId={site.id} enabled={site.alertsEnabled} email={site.alertEmail} />
      {/* key: start fresh (new suggested name) whenever the site is renamed */}
      <Duplicate key={site.name} siteId={site.id} name={site.name} />
      <DangerZone siteId={site.id} subdomain={site.subdomain} live={live} />
    </div>
  );
}

function Card({ title, description, children, tone = "default" }: { title: string; description: string; children: ReactNode; tone?: "default" | "danger" }) {
  return (
    <section className={`card p-6 ${tone === "danger" ? "border-rose-200" : ""}`}>
      <h2 className={`text-lg font-extrabold ${tone === "danger" ? "text-rose-700" : ""}`}>{title}</h2>
      <p className="mb-5 mt-1 text-sm text-slate-600">{description}</p>
      {children}
    </section>
  );
}

function useRefresh(siteId: string) {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: ["site", siteId] }), qc.invalidateQueries({ queryKey: ["sites"] })]);
}

/* ---------- Name and address ---------- */

function General({ siteId, name, subdomain, live }: { siteId: string; name: string; subdomain: string; live: boolean }) {
  const refresh = useRefresh(siteId);
  const [newName, setNewName] = useState(name);
  const [newAddress, setNewAddress] = useState(subdomain);
  const [addressOk, setAddressOk] = useState(true);
  useEffect(() => {
    setNewName(name);
    setNewAddress(subdomain);
  }, [name, subdomain]);

  const addressChanged = newAddress !== subdomain;
  const changed = newName.trim() !== name || addressChanged;

  const save = useMutation({
    mutationFn: async () => {
      if (
        addressChanged &&
        live &&
        !(await confirmDialog({
          title: "Change the web address?",
          message: `${subdomain}.siteryze.com will stop working straight away. Anyone using the old link, or old printed material, will not find your site.`,
          confirmLabel: "Change address",
          danger: true,
        }))
      )
        return null;
      return (await api.patch(`/sites/${siteId}`, { ...(newName.trim() !== name ? { name: newName.trim() } : {}), ...(addressChanged ? { subdomain: newAddress } : {}) })).data;
    },
    onSuccess: async (data) => {
      if (!data) return;
      await refresh();
      toast.success("Settings saved");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Card title="Name and web address" description="The name appears in your site's header and on the dashboard.">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <label className="block space-y-1.5">
          <span className="label">Site name</span>
          <input className="input" value={newName} maxLength={100} onChange={(e) => setNewName(e.target.value)} />
        </label>
        <div className="space-y-1.5">
          <label className="label" htmlFor="site-address">
            Web address
          </label>
          <AddressInput id="site-address" value={newAddress} onChange={setNewAddress} siteId={siteId} onStatus={setAddressOk} />
          {addressChanged && live && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Your site is live. The old address will stop working as soon as you save.
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <button className="btn" disabled={!changed || !newName.trim() || (addressChanged && !addressOk) || save.isPending}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
          </button>
          {changed && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                setNewName(name);
                setNewAddress(subdomain);
              }}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </Card>
  );
}

/* ---------- Enquiry alerts ---------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function EnquiryAlerts({ siteId, enabled, email }: { siteId: string; enabled: boolean; email: string | null }) {
  const refresh = useRefresh(siteId);
  const me = useAuth((s) => s.user);
  const [address, setAddress] = useState(email ?? "");
  useEffect(() => setAddress(email ?? ""), [email]);

  const trimmed = address.trim().toLowerCase();
  const valid = trimmed === "" || EMAIL_RE.test(trimmed);
  const changed = trimmed !== (email ?? "");
  const defaultTo = me?.role === "OWNER" ? `your sign-in email (${me.email})` : "the owner's sign-in email";

  const update = useMutation({
    mutationFn: async (body: { alertsEnabled?: boolean; alertEmail?: string }) => (await api.patch(`/sites/${siteId}`, body)).data,
    onSuccess: async (_d, body) => {
      await refresh();
      toast.success(body.alertsEnabled === undefined ? "Alert address saved" : body.alertsEnabled ? "Enquiry alerts on" : "Enquiry alerts off");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const test = useMutation({
    mutationFn: async () => (await api.post<{ sentTo: string[]; delivered: boolean }>(`/sites/${siteId}/alerts/test`)).data,
    onSuccess: (r) =>
      r.delivered
        ? toast.success(`Test email sent to ${r.sentTo.join(", ")}. Check your spam folder if it doesn't arrive.`)
        : toast.info(`Email sending isn't set up on this server yet, so the test email for ${r.sentTo.join(", ")} was printed in the API terminal instead.`),
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Card title="Enquiry alerts" description="Get an email as soon as someone sends an enquiry from your website. Every enquiry is also kept in Enquiries.">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4">
          <div className="flex items-center gap-3">
            <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${enabled ? "bg-brand-100 text-brand-700" : "bg-slate-200 text-slate-600"}`}>
              {enabled ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
            </span>
            <div>
              <p className="font-bold">{enabled ? "Alerts on" : "Alerts off"}</p>
              <p className="text-sm text-slate-500">{enabled ? `Sent to ${email ?? defaultTo}` : "New enquiries only appear in Enquiries."}</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Email me about new enquiries"
            disabled={update.isPending}
            onClick={() => update.mutate({ alertsEnabled: !enabled })}
            className={`relative h-7 w-12 shrink-0 rounded-full transition ${enabled ? "bg-brand-600" : "bg-slate-300"} disabled:opacity-60`}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-6" : "left-1"}`} />
          </button>
        </div>

        {enabled && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (valid && changed) update.mutate({ alertEmail: trimmed });
            }}
          >
            <label className="block space-y-1.5">
              <span className="label">Send alerts to</span>
              <input
                className="input"
                type="email"
                maxLength={200}
                placeholder={me?.email ?? "you@example.com"}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                aria-invalid={!valid}
              />
              <span className={`block text-xs ${valid ? "text-slate-500" : "text-rose-600"}`}>
                {valid ? `Leave empty to use ${defaultTo}. Use a shared inbox like sales@ so the whole team sees them.` : "Enter a valid email or leave it empty"}
              </span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button className="btn" disabled={!changed || !valid || update.isPending}>
                {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save address
              </button>
              <button type="button" className="btn-outline" disabled={changed || test.isPending} onClick={() => test.mutate()} title={changed ? "Save the address first" : undefined}>
                {test.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send a test email
              </button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}

/* ---------- Publish / unpublish ---------- */

function Publishing({ siteId, subdomain, live, hasDraft, upToDate }: { siteId: string; subdomain: string; live: boolean; hasDraft: boolean; upToDate: boolean }) {
  const refresh = useRefresh(siteId);
  const publish = useMutation({
    mutationFn: () => api.post(`/sites/${siteId}/publish`),
    onSuccess: async () => {
      await refresh();
      toast.success("Published! Your site is live.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const unpublish = useMutation({
    mutationFn: async () => {
      const ok = await confirmDialog({
        title: "Take your site offline?",
        message: "Visitors will see “not found” until you publish again. Your pages, history and enquiries are kept.",
        confirmLabel: "Unpublish",
        danger: true,
      });
      if (!ok) return null;
      return api.post(`/sites/${siteId}/unpublish`);
    },
    onSuccess: async (res) => {
      if (!res) return;
      await refresh();
      toast.success("Your site is now offline");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Card title="Publishing" description="Control whether visitors can see your site.">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4">
        <div className="flex items-center gap-3">
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${live ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>
            <Globe className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold">{live ? (upToDate ? "Live" : "Live, with unpublished edits") : "Offline"}</p>
            {live ? (
              <a href={siteUrl(subdomain)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-brand-700 hover:underline">
                {subdomain}.siteryze.com <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <p className="text-sm text-slate-500">Only you can see it, in the editor and preview.</p>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          {(!live || !upToDate) && (
            <button className="btn py-2" disabled={!hasDraft || publish.isPending} onClick={() => publish.mutate()}>
              {publish.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />} Publish
            </button>
          )}
          {live && (
            <button className="btn-outline py-2" disabled={unpublish.isPending} onClick={() => unpublish.mutate()}>
              <PowerOff className="h-4 w-4" /> Unpublish
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}

/* ---------- Duplicate ---------- */

function Duplicate({ siteId, name }: { siteId: string; name: string }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [copyName, setCopyName] = useState(`${name} (copy)`);
  const [address, setAddress] = useState("");
  const [addressOk, setAddressOk] = useState(false);

  const duplicate = useMutation({
    mutationFn: async () => (await api.post<{ id: string }>(`/sites/${siteId}/duplicate`, { name: copyName.trim(), subdomain: address })).data,
    onSuccess: async (copy) => {
      await qc.invalidateQueries({ queryKey: ["sites"] });
      toast.success("Copy created. Opening it in the editor.");
      router.push(`/sites/${copy.id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Card title="Duplicate this site" description="Start a new site from this one's current pages and style, for example for a second branch. The copy starts as a draft; enquiries and history are not copied.">
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          duplicate.mutate();
        }}
      >
        <label className="block space-y-1.5">
          <span className="label">Name of the copy</span>
          <input className="input" value={copyName} maxLength={100} onChange={(e) => setCopyName(e.target.value)} />
        </label>
        <div className="space-y-1.5">
          <label className="label" htmlFor="copy-address">
            Web address for the copy
          </label>
          <AddressInput id="copy-address" value={address} onChange={setAddress} onStatus={setAddressOk} />
        </div>
        <div className="sm:col-span-2">
          <button className="btn-outline" disabled={!copyName.trim() || !addressOk || duplicate.isPending}>
            {duplicate.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />} Duplicate site
          </button>
        </div>
      </form>
    </Card>
  );
}

/* ---------- Delete ---------- */

function DangerZone({ siteId, subdomain, live }: { siteId: string; subdomain: string; live: boolean }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [typed, setTyped] = useState("");
  const remove = useMutation({
    mutationFn: () => api.delete(`/sites/${siteId}`, { data: { confirmSubdomain: typed.trim().toLowerCase() } }),
    onSuccess: async () => {
      qc.removeQueries({ queryKey: ["site", siteId] });
      await qc.invalidateQueries({ queryKey: ["sites"] });
      await qc.invalidateQueries({ queryKey: ["enquiries"] });
      toast.success("Site deleted");
      router.replace("/dashboard");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const matches = typed.trim().toLowerCase() === subdomain;

  return (
    <Card tone="danger" title="Delete this site" description="Permanently removes the site, all its pages, its version history and its enquiries. Uploaded images and your logo are kept. This cannot be undone.">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (matches) remove.mutate();
        }}
      >
        {live && (
          <p className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> This site is live. Visitors will see “not found” immediately.
          </p>
        )}
        <label className="block space-y-1.5">
          <span className="label">
            Type <span className="font-mono text-rose-700">{subdomain}</span> to confirm
          </span>
          <input className="input" value={typed} autoComplete="off" spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
        </label>
        <button className="btn-danger" disabled={!matches || remove.isPending}>
          {remove.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Delete site permanently
        </button>
      </form>
    </Card>
  );
}

