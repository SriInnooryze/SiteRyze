"use client";

import type { Theme } from "@siteryze/shared";
import { Check } from "lucide-react";
import { Field } from "./fields";

/** One-click colour combinations; the owner can still fine-tune each colour. */
const PRESETS: { name: string; primary: string; accent: string }[] = [
  { name: "Midnight", primary: "#111827", accent: "#22c55e" },
  { name: "Ocean", primary: "#0c4a6e", accent: "#f97316" },
  { name: "Royal", primary: "#3b0764", accent: "#f59e0b" },
  { name: "Industrial", primary: "#1f3a5f", accent: "#e0812b" },
  { name: "Berry", primary: "#831843", accent: "#38bdf8" },
  { name: "Forest", primary: "#14532d", accent: "#facc15" },
];

export function ThemePanel({ theme, onChange }: { theme: Theme; onChange: (next: Theme) => void }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="label mb-2">Colour presets</p>
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => {
            const active = p.primary === theme.primary && p.accent === theme.accent;
            return (
              <button
                key={p.name}
                type="button"
                onClick={() => onChange({ ...theme, primary: p.primary, accent: p.accent })}
                className={`relative overflow-hidden rounded-xl border p-1.5 text-left transition ${active ? "border-brand-500 ring-2 ring-brand-100" : "border-slate-200 hover:border-brand-300"}`}
              >
                <span className="flex h-8 overflow-hidden rounded-lg">
                  <span className="flex-[2]" style={{ background: p.primary }} />
                  <span className="flex-1" style={{ background: p.accent }} />
                </span>
                <span className="mt-1 block text-[11px] font-semibold text-slate-600">{p.name}</span>
                {active && (
                  <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-white">
                    <Check className="h-3 w-3 text-brand-600" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <ColourField label="Main colour" value={theme.primary} onChange={(primary) => onChange({ ...theme, primary })} />
        <ColourField label="Button colour" value={theme.accent} onChange={(accent) => onChange({ ...theme, accent })} />
      </div>

      <Segmented
        label="Font"
        value={theme.font}
        options={[
          { value: "sans", label: "Modern", sample: "font-sans" },
          { value: "serif", label: "Classic", sample: "font-serif" },
        ]}
        onChange={(font) => onChange({ ...theme, font: font as Theme["font"] })}
      />
      <Segmented
        label="Corners"
        value={theme.corners}
        options={[
          { value: "rounded", label: "Rounded", sample: "" },
          { value: "square", label: "Square", sample: "" },
        ]}
        onChange={(corners) => onChange({ ...theme, corners: corners as Theme["corners"] })}
      />
      <Segmented
        label="Banner style"
        value={theme.hero ?? "photo"}
        options={[
          { value: "split", label: "Light", sample: "" },
          { value: "photo", label: "Photo", sample: "" },
          { value: "band", label: "Colour", sample: "" },
        ]}
        onChange={(hero) => onChange({ ...theme, hero: hero as Theme["hero"] })}
      />
    </div>
  );
}

function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <span className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
        <input type="color" aria-label={label} className="h-8 w-8 cursor-pointer rounded-lg border-0 bg-transparent p-0" value={value} onChange={(e) => onChange(e.target.value)} />
        <span className="font-mono text-xs uppercase text-slate-600">{value}</span>
      </span>
    </Field>
  );
}

function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; sample: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <p className="label mb-2">{label}</p>
      <div className="grid gap-1 rounded-xl bg-slate-100 p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${o.sample} ${value === o.value ? "bg-white text-ink shadow-sm" : "text-slate-500 hover:text-ink"}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
