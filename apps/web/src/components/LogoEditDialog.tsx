"use client";

import { type LogoFit, type LogoShape, type LogoSize, type LogoStyle } from "@siteryze/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { SiteLogo } from "@/components/site/SiteLogo";
import { confirmDialog, toast } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import type { BusinessInfo } from "@/lib/types";

const SHAPES: { value: LogoShape; label: string; hint: string; tile: string }[] = [
  { value: "original", label: "Original", hint: "As uploaded", tile: "h-5 w-9 rounded-[3px] border-dashed" },
  { value: "rectangle", label: "Rectangle", hint: "Wide, soft corners", tile: "h-6 w-10 rounded-md" },
  { value: "rounded", label: "Rounded", hint: "Square, round corners", tile: "h-8 w-8 rounded-[24%]" },
  { value: "square", label: "Square", hint: "Sharp corners", tile: "h-8 w-8" },
  { value: "circle", label: "Circle", hint: "Round badge", tile: "h-8 w-8 rounded-full" },
];
const SIZES: { value: LogoSize; label: string }[] = [
  { value: "sm", label: "Small" },
  { value: "md", label: "Medium" },
  { value: "lg", label: "Large" },
];
const FITS: { value: LogoFit; label: string }[] = [
  { value: "fill", label: "Fill the shape" },
  { value: "fit", label: "Show whole logo" },
];

/** Popup for choosing how the logo looks in every site header, with a live preview. */
export function LogoEditDialog({ business, onClose }: { business: BusinessInfo; onClose: () => void }) {
  const qc = useQueryClient();
  const [style, setStyle] = useState<LogoStyle>(business.logoStyle);
  const saveBtn = useRef<HTMLButtonElement>(null);
  const changed = JSON.stringify(style) !== JSON.stringify(business.logoStyle);
  const set = (patch: Partial<LogoStyle>) => setStyle((s) => ({ ...s, ...patch }));

  const save = useMutation({
    mutationFn: async () => (await api.put<BusinessInfo>("/business/logo/style", style)).data,
    onSuccess: (data) => {
      qc.setQueryData(["business"], data);
      qc.invalidateQueries({ queryKey: ["site"] });
      toast.success("Logo saved. It's updated on all your sites.");
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  async function close() {
    if (save.isPending) return;
    if (changed && !(await confirmDialog({ title: "Discard your changes?", message: "Your logo will stay as it was.", confirmLabel: "Discard", danger: true }))) return;
    onClose();
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => saveBtn.current?.focus(), []);

  const original = style.shape === "original";

  return (
    <div className="fixed inset-0 z-[80] flex animate-fade-in items-center justify-center bg-ink/40 p-4 backdrop-blur-sm" onClick={() => void close()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="logo-edit-title"
        className="flex max-h-[92vh] w-full max-w-2xl animate-pop-in flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="logo-edit-title" className="text-lg font-bold">
              Edit logo
            </h2>
            <p className="text-sm text-slate-600">Choose how your logo looks in the header of all your sites.</p>
          </div>
          <button className="btn-ghost -mr-2 p-2" onClick={() => void close()} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto px-6 py-5">
          {/* Live preview: a site header as visitors will see it */}
          <div>
            <p className="label mb-2">Preview</p>
            <div className="rounded-xl bg-slate-100 p-3 sm:p-4">
              <div className="flex min-h-[72px] items-center justify-between gap-3 rounded-lg border border-black/5 bg-white px-4 py-3 shadow-sm">
                <div className="flex min-w-0 items-center gap-3">
                  {business.logoMediaId && <SiteLogo mediaId={business.logoMediaId} style={style} alt="Logo preview" />}
                  <span className="truncate text-lg font-extrabold tracking-tight text-ink">{business.name}</span>
                </div>
                <div className="hidden gap-4 text-sm font-semibold text-slate-500 sm:flex" aria-hidden="true">
                  <span>Home</span>
                  <span>About</span>
                  <span>Contact</span>
                </div>
              </div>
            </div>
          </div>

          <fieldset>
            <legend className="label mb-2">Shape</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {SHAPES.map((s) => {
                const on = style.shape === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ shape: s.value })}
                    className={`flex flex-col items-center gap-2 rounded-xl border-2 px-2 py-3 text-center transition ${
                      on ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <span className="flex h-9 items-center">
                      <span className={`border-2 ${on ? "border-brand-700 bg-brand-100" : "border-slate-400 bg-slate-100"} ${s.tile}`} />
                    </span>
                    <span className="text-sm font-semibold">{s.label}</span>
                    <span className="text-[11px] leading-tight text-slate-500">{s.hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid gap-5 sm:grid-cols-2">
            <fieldset>
              <legend className="label mb-2">Size</legend>
              <Segmented options={SIZES} value={style.size} onChange={(size) => set({ size })} />
            </fieldset>
            <fieldset disabled={original}>
              <legend className="label mb-2">Fit</legend>
              <Segmented options={FITS} value={style.fit} onChange={(fit) => set({ fit })} />
              <p className="mt-1.5 text-xs text-slate-500">
                {original ? "Not needed for Original: the whole logo always shows." : style.fit === "fill" ? "Covers the shape; edges may be trimmed." : "Shows the whole logo on white."}
              </p>
            </fieldset>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
          <p className="text-xs text-slate-500">{changed ? "Unsaved changes" : "No changes yet"}</p>
          <div className="flex gap-2">
            <button className="btn-outline" onClick={() => void close()} disabled={save.isPending}>
              Cancel
            </button>
            <button ref={saveBtn} className="btn" onClick={() => save.mutate()} disabled={!changed || save.isPending}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-lg px-2 py-1.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
              on ? "bg-white text-brand-800 shadow-sm ring-1 ring-black/5" : "text-slate-600 hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
