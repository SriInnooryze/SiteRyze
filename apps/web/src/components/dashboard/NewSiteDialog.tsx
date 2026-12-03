"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AddressInput } from "@/components/AddressInput";
import { FormError } from "@/components/AuthLayout";
import { toast } from "@/components/ui/feedback";
import { useAiStatus } from "@/components/editor/AiDraftDialog";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { SiteThumb } from "./SiteThumb";

export interface LayoutSummary {
  key: string;
  name: string;
  type: "B2B" | "B2C";
  description: string;
  pages: string[];
  theme: { primary: string; accent: string; corners: string };
}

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
  const [layoutKey, setLayoutKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [addressOk, setAddressOk] = useState(false);
  const ai = useAiStatus();
  const [withAi, setWithAi] = useState(true);
  const aiOn = Boolean(ai.data?.available) && withAi;

  // Suggest the first layout matching the business type (B2B/B2C).
  const recommended = layouts.data?.find((l) => l.type === business?.type)?.key;
  const chosen = layoutKey ?? recommended ?? layouts.data?.[0]?.key ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const create = useMutation({
    mutationFn: async () => (await api.post<{ id: string }>("/sites", { name, subdomain, layoutKey: chosen })).data,
    onSuccess: (site) => {
      qc.invalidateQueries({ queryKey: ["sites"] });
      toast.success(aiOn ? "Website created. Now a few questions for your draft." : "Website created. Let's make it yours.");
      router.push(`/sites/${site.id}${aiOn ? "?draft=1" : ""}`);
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
              <Sparkles className="h-3 w-3" /> New website
            </span>
            <h2 id="new-site-title" className="mt-2 text-2xl font-extrabold">
              Let's set up your website
            </h2>
            <p className="text-sm text-slate-600">Pick a starting layout. You can change every word, photo and colour later.</p>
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
                  if (!subdomainEdited) setSubdomain(slugify(e.target.value));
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
                onStatus={setAddressOk}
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
              {layouts.data?.map((l) => {
                const active = l.key === chosen;
                return (
                  <button
                    type="button"
                    key={l.key}
                    aria-pressed={active}
                    onClick={() => setLayoutKey(l.key)}
                    className={`relative rounded-2xl border p-3 text-left transition ${active ? "border-brand-500 bg-brand-50/60 ring-4 ring-brand-100" : "border-slate-200 hover:border-brand-300 hover:shadow-card"}`}
                  >
                    {active && (
                      <span className="brand-gradient absolute right-3 top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full text-white">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <SiteThumb theme={l.theme} />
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
            {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Create and start editing
          </button>
        </div>
      </form>
    </div>
  );
}
