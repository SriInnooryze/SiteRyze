"use client";

import { AI_GOALS, AI_TONES, businessFactsSchema, emptyFacts, type BusinessFacts, type SiteContent } from "@siteryze/shared";
import { useQuery } from "@tanstack/react-query";
import { Info, Loader2, Plus, RefreshCw, ShieldCheck, Sparkles, Trash2, WifiOff, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { FormError } from "@/components/AuthLayout";
import { api, errorMessage } from "@/lib/api";
import type { AiDraftResult, AiStatus, BusinessInfo } from "@/lib/types";

const GOAL_LABEL: Record<BusinessFacts["goal"], string> = {
  enquiries: "Get enquiries",
  quotes: "Get quote requests",
  bookings: "Get bookings or visits",
  calls: "Get phone calls",
};
const TONE_LABEL: Record<BusinessFacts["tone"], string> = { professional: "Professional", friendly: "Friendly", bold: "Bold" };

export const useAiStatus = () => useQuery({ queryKey: ["ai-status"], queryFn: async () => (await api.get<AiStatus>("/ai/status")).data });

/**
 * Asks the owner about their business, then has the AI write the site's text.
 * The result is handed back to the editor unsaved, as one undoable change.
 */
export function AiDraftDialog({
  siteId,
  content,
  initialTone,
  onDraft,
  onClose,
}: {
  siteId: string;
  content: SiteContent;
  /** From the style picked for a new site; wins over the tone saved last time. */
  initialTone?: BusinessFacts["tone"];
  onDraft: (r: AiDraftResult) => void;
  onClose: () => void;
}) {
  const business = useQuery({ queryKey: ["business"], queryFn: async () => (await api.get<BusinessInfo>("/business")).data });
  const status = useAiStatus();
  const { refetch: refetchStatus } = status;
  const [facts, setFacts] = useState<BusinessFacts | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Check the writer is up each time the dialog opens, not from a cached answer.
  useEffect(() => {
    void refetchStatus();
  }, [refetchStatus]);

  // Pre-fill with the answers given last time.
  useEffect(() => {
    if (business.data && !facts) setFacts({ ...emptyFacts(), ...business.data.facts, ...(initialTone ? { tone: initialTone } : {}) });
  }, [business.data, facts, initialTone]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  const set = <K extends keyof BusinessFacts>(k: K, v: BusinessFacts[K]) => setFacts((f) => (f ? { ...f, [k]: v } : f));
  const setContact = (k: keyof BusinessFacts["contact"], v: string) => setFacts((f) => (f ? { ...f, contact: { ...f.contact, [k]: v } } : f));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!facts) return;
    const cleanFacts = { ...facts, services: facts.services.filter((s) => s.name.trim()) };
    const checked = businessFactsSchema.safeParse(cleanFacts);
    if (!checked.success) {
      const issue = checked.error.issues[0];
      setError(`${issue.path.join(" ") || "Form"}: ${issue.message}`);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await api.post<AiDraftResult>(`/ai/sites/${siteId}/draft`, { facts: checked.data, content });
      onDraft(res.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      void status.refetch();
    }
  }

  const s = status.data;
  const outOfDrafts = s && s.draftsLeftToday <= 0;
  const offline = s?.available === true && !s.online;

  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => !busy && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-draft-title"
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between border-b border-slate-100 p-6">
          <div>
            <span className="badge-brand">
              <Sparkles className="h-3 w-3" /> AI first draft
            </span>
            <h2 id="ai-draft-title" className="mt-2 text-2xl font-extrabold">
              Tell us about your business
            </h2>
            <p className="text-sm text-slate-600">We'll write your headlines, descriptions and Google text from your answers. You review everything before it goes live.</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="btn-ghost" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!facts ? (
          <div className="flex justify-center p-10">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : (
          <div className="space-y-5 overflow-y-auto p-6">
            <label className="block space-y-1.5">
              <span className="label">What does your business do? *</span>
              <textarea
                className="input resize-y"
                rows={3}
                maxLength={500}
                required
                placeholder="e.g. We make hydraulic seals and gaskets for presses and earth-movers."
                value={facts.summary}
                onChange={(e) => set("summary", e.target.value)}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="label">Who are your customers?</span>
                <input className="input" maxLength={200} placeholder="e.g. plant maintenance teams" value={facts.audience} onChange={(e) => set("audience", e.target.value)} />
              </label>
              <label className="block space-y-1.5">
                <span className="label">Where do you work?</span>
                <input className="input" maxLength={120} placeholder="e.g. Chennai and across Tamil Nadu" value={facts.area} onChange={(e) => set("area", e.target.value)} />
              </label>
            </div>

            <div className="space-y-2">
              <p className="flex items-center justify-between">
                <span className="label">Products or services</span>
                <span className="text-[11px] text-slate-400">{facts.services.length}/12</span>
              </p>
              {facts.services.map((svc, i) => (
                <div key={i} className="grid gap-2 rounded-2xl border border-slate-200 p-3 sm:grid-cols-[1fr_1.4fr_auto]">
                  <input
                    className="input py-2"
                    maxLength={80}
                    placeholder="Name, e.g. Hydraulic seals"
                    aria-label={`Service ${i + 1} name`}
                    value={svc.name}
                    onChange={(e) => set("services", facts.services.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                  />
                  <input
                    className="input py-2"
                    maxLength={300}
                    placeholder="A few words about it (optional)"
                    aria-label={`Service ${i + 1} details`}
                    value={svc.details}
                    onChange={(e) => set("services", facts.services.map((x, j) => (j === i ? { ...x, details: e.target.value } : x)))}
                  />
                  <button type="button" className="btn-ghost px-2" aria-label={`Remove service ${i + 1}`} onClick={() => set("services", facts.services.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {facts.services.length < 12 && (
                <button type="button" className="btn-outline btn-sm" onClick={() => set("services", [...facts.services, { name: "", details: "" }])}>
                  <Plus className="h-3.5 w-3.5" /> Add a product or service
                </button>
              )}
            </div>

            <label className="block space-y-1.5">
              <span className="label">What makes you different?</span>
              <textarea
                className="input resize-y"
                rows={2}
                maxLength={500}
                placeholder="e.g. Same-week dispatch on stocked sizes. Family-run since 1998."
                value={facts.difference}
                onChange={(e) => set("difference", e.target.value)}
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="label">Main goal of the website</span>
                <select className="input" value={facts.goal} onChange={(e) => set("goal", e.target.value as BusinessFacts["goal"])}>
                  {AI_GOALS.map((g) => (
                    <option key={g} value={g}>
                      {GOAL_LABEL[g]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="label">Tone</span>
                <select className="input" value={facts.tone} onChange={(e) => set("tone", e.target.value as BusinessFacts["tone"])}>
                  {AI_TONES.map((t) => (
                    <option key={t} value={t}>
                      {TONE_LABEL[t]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <fieldset className="space-y-2">
              <legend className="label">Contact details (optional, shown on your Contact page)</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                <input className="input py-2" maxLength={30} placeholder="Phone" aria-label="Phone" value={facts.contact.phone} onChange={(e) => setContact("phone", e.target.value)} />
                <input className="input py-2" type="email" maxLength={200} placeholder="Email" aria-label="Email" value={facts.contact.email} onChange={(e) => setContact("email", e.target.value)} />
              </div>
              <input className="input py-2" maxLength={300} placeholder="Address" aria-label="Address" value={facts.contact.address} onChange={(e) => setContact("address", e.target.value)} />
            </fieldset>

            <p className="flex gap-2 rounded-2xl bg-emerald-50 p-3 text-xs text-emerald-900">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                We only use what you write here. The AI never adds prices, customer quotes, numbers, awards or certifications you didn't give us, and leaves those
                sections for you. Replaces the current text on banners, intros and descriptions; press Ctrl+Z to undo.
              </span>
            </p>
            {s?.available === false && (
              <p className="flex gap-2 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900">
                <Info className="h-4 w-4 shrink-0" /> AI drafts are not switched on for this server yet.
              </p>
            )}
            {offline && (
              <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <WifiOff className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="flex-1">
                  <strong>The AI writer is offline right now.</strong> Fill in your answers anyway; they are kept. Try again in a few minutes.
                </span>
                <button type="button" className="btn-outline btn-sm shrink-0" disabled={status.isFetching} onClick={() => void refetchStatus()}>
                  <RefreshCw className={`h-3.5 w-3.5 ${status.isFetching ? "animate-spin" : ""}`} /> Check again
                </button>
              </div>
            )}
            <FormError message={error} />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 p-4">
          <span className="text-xs text-slate-500">{s?.available && `${s.draftsLeftToday} draft${s.draftsLeftToday === 1 ? "" : "s"} left today`}</span>
          <div className="flex gap-2">
            <button type="button" className="btn-outline" onClick={onClose} disabled={busy}>
              {busy ? "Please wait" : "Not now"}
            </button>
            <button className="btn" disabled={busy || !facts || !s?.available || offline || outOfDrafts} title={offline ? "The AI writer is offline" : undefined}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {busy ? "Writing your draft…" : "Write my draft"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
