"use client";

import { suggestLayoutKey } from "@siteryze/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Check, LayoutTemplate, Loader2, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AddressInput } from "@/components/AddressInput";
import { FormError } from "@/components/AuthLayout";
import { toast } from "@/components/ui/feedback";
import { useAiStatus } from "@/components/editor/AiDraftDialog";
import { api, errorMessage } from "@/lib/api";
import type { BusinessInfo } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { SiteThumb } from "./SiteThumb";

export interface StyleDirectionSummary {
  key: string;
  name: string;
  description: string;
  tone: "professional" | "friendly" | "bold";
  theme: { primary: string; accent: string; font: string; corners: string; hero?: string };
}

export interface LayoutSummary {
  key: string;
  name: string;
  type: "B2B" | "B2C";
  description: string;
  pages: string[];
  theme: { primary: string; accent: string; corners: string; hero?: string };
  directions: StyleDirectionSummary[];
}

const TONE_LABEL: Record<StyleDirectionSummary["tone"], string> = { professional: "Professional tone", friendly: "Friendly tone", bold: "Bold tone" };

/** "my Company Ltd!" -> "my-company-ltd" */
const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);

/** Pick a name, a web address and a layout, then go straight to the editor. */
export function NewSiteDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const qc = useQueryClient();
  const business = useAuth((s) => s.business);
  const layouts = useQuery({ queryKey: ["layouts"], queryFn: async () => (await api.get<LayoutSummary[]>("/layouts")).data });

  const [name, setName] = useState(business?.name ?? "");
  const [subdomain, setSubdomain] = useState(slugify(business?.name ?? ""));
  const [subdomainEdited, setSubdomainEdited] = useState(false);
  // While the address is our suggestion, a taken one moves on to "name-2", "name-3"...
  const [suggestion, setSuggestion] = useState(1);
  const [layoutKey, setLayoutKey] = useState<string | null>(null);
  const [directionKey, setDirectionKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [addressOk, setAddressOk] = useState(false);
  const ai = useAiStatus();
  const [withAi, setWithAi] = useState(true);
  const aiOn = Boolean(ai.data?.available) && withAi;

  const info = useQuery({ queryKey: ["business"], queryFn: async () => (await api.get<BusinessInfo>("/business")).data });
  // "Recommended" only when the industry typed at sign-up matches; otherwise start
  // on the first layout of the business's type (B2B/B2C), without a label.
  const recommended = layouts.data ? suggestLayoutKey(layouts.data, { type: business?.type, industry: info.data?.industry }) : null;
  const sameType = layouts.data?.find((l) => l.type === business?.type)?.key;
  const chosen = layoutKey ?? recommended ?? sameType ?? layouts.data?.[0]?.key ?? null;
  // The business's own type first, so its layouts are the first ones seen.
  const ordered = [...(layouts.data ?? [])].sort((a, b) => Number(b.type === business?.type) - Number(a.type === business?.type));
  const chosenLayout = layouts.data?.find((l) => l.key === chosen);
  const directions = chosenLayout?.directions ?? [];
  const direction = directions.find((d) => d.key === directionKey) ?? directions[0] ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const create = useMutation({
    mutationFn: async () => (await api.post<{ id: string }>("/sites", { name, subdomain, layoutKey: chosen, directionKey: direction?.key })).data,
    onSuccess: (site) => {
      qc.invalidateQueries({ queryKey: ["sites"] });
      toast.success(aiOn ? "Website created. Now a few questions for your draft." : "Website created. Let's make it yours.");
      // The style's tone becomes the AI draft's starting tone.
      router.push(`/sites/${site.id}${aiOn ? `?draft=1${direction ? `&tone=${direction.tone}` : ""}` : ""}`);
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    create.mutate();
  }

  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-site-title"
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between border-b border-slate-100 p-6">
          <div>
            <span className="badge-brand">
              <LayoutTemplate className="h-3 w-3" /> New website
            </span>
            <h2 id="new-site-title" className="mt-2 text-2xl font-extrabold">
              Let's set up your website
            </h2>
            <p className="text-sm text-slate-600">Pick a layout for your industry, then a style. You can change every word, photo and colour later.</p>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="label">Website name</span>
              <input
                className="input"
                required
                maxLength={100}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!subdomainEdited) {
                    setSubdomain(slugify(e.target.value));
                    setSuggestion(1);
                  }
                }}
              />
            </label>
            <div className="space-y-1.5">
              <label className="label" htmlFor="new-site-address">
                Web address
              </label>
              <AddressInput
                id="new-site-address"
                value={subdomain}
                onStatus={(available) => {
                  setAddressOk(available);
                  const base = slugify(name).slice(0, 29);
                  if (!available && !subdomainEdited && base.length >= 3 && suggestion < 9) {
                    setSuggestion(suggestion + 1);
                    setSubdomain(`${base}-${suggestion + 1}`);
                  }
                }}
                onChange={(v) => {
                  setSubdomain(v);
                  setSubdomainEdited(true);
                }}
              />
            </div>
          </div>

          <fieldset>
            <legend className="label mb-2">Starting layout</legend>
            {layouts.isLoading && <p className="text-sm text-slate-500">Loading layouts…</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              {ordered.map((l) => {
                const active = l.key === chosen;
                return (
                  <button
                    type="button"
                    key={l.key}
                    aria-pressed={active}
                    onClick={() => {
                      setLayoutKey(l.key);
                      setDirectionKey(null);
                    }}
                    className={`relative rounded-2xl border p-3 text-left transition ${active ? "border-brand-500 bg-brand-50/60 ring-4 ring-brand-100" : "border-slate-200 hover:border-brand-300 hover:shadow-card"}`}
                  >
                    {active && (
                      <span className="absolute bg-brand-600  right-3 top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <SiteThumb theme={l.key === chosen && direction ? direction.theme : l.theme} />
                    <div className="mt-3 flex items-center gap-2">
                      <span className="font-bold">{l.name}</span>
                      <span className="badge-draft">{l.type}</span>
                      {l.key === recommended && <span className="badge-brand">Recommended</span>}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{l.description}</p>
                    <p className="mt-2 flex flex-wrap gap-1">
                      {l.pages.map((p) => (
                        <span key={p} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                          {p}
                        </span>
                      ))}
                    </p>
                  </button>
                );
              })}
            </div>
          </fieldset>
          {directions.length > 0 && (
            <fieldset>
              <legend className="label mb-2">Style for {chosenLayout?.name}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {directions.map((d) => {
                  const active = d.key === direction?.key;
                  return (
                    <button
                      type="button"
                      key={d.key}
                      aria-pressed={active}
                      onClick={() => setDirectionKey(d.key)}
                      className={`relative rounded-2xl border p-3 text-left transition ${active ? "border-brand-500 bg-brand-50/60 ring-4 ring-brand-100" : "border-slate-200 hover:border-brand-300 hover:shadow-card"}`}
                    >
                      {active && (
                        <span className="absolute bg-brand-600  right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                      <span className="flex items-center gap-1.5">
                        <span className="h-5 w-5 rounded-md ring-1 ring-black/10" style={{ background: d.theme.primary }} />
                        <span className="h-5 w-5 rounded-full ring-1 ring-black/10" style={{ background: d.theme.accent }} />
                        <span className={`ml-1 text-lg font-bold leading-none text-slate-700 ${d.theme.font === "serif" ? "font-serif" : ""}`}>Aa</span>
                      </span>
                      <span className="mt-2 block font-bold">{d.name}</span>
                      <span className="mt-0.5 block text-xs text-slate-600">{d.description}</span>
                      <span className="mt-2 flex flex-wrap gap-1">
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">{TONE_LABEL[d.tone]}</span>
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">{d.theme.corners === "square" ? "Sharp corners" : "Soft corners"}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
          {ai.data?.available && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" checked={withAi} onChange={(e) => setWithAi(e.target.checked)} />
              <span>
                <span className="flex items-center gap-1.5 font-semibold">
                  <Sparkles className="h-4 w-4 text-brand-600" /> Write a first draft for me
                </span>
                <span className="block text-sm text-slate-600">Answer a few questions about your business and we'll fill in your headlines, descriptions and Google text. You review it before anything goes live.</span>
              </span>
            </label>
          )}
          <FormError message={error} />
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 p-4">
          <button type="button" className="btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button className="btn" disabled={create.isPending || !chosen || !addressOk}>
            Create and start editing
            {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </div>
  );
}
