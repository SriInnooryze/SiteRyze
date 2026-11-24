"use client";

import { moveItem } from "@siteryze/shared";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

/** Small form building blocks shared by every section form. */

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between">
        <span className="label">{label}</span>
        {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

export function TextInput({ label, value, onChange, max, hint }: { label: string; value: string; onChange: (v: string) => void; max: number; hint?: string }) {
  return (
    <div className="space-y-1">
      <Field label={label} hint={value.length > max * 0.8 ? `${value.length}/${max}` : undefined}>
        <input className="input" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      </Field>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, value, onChange, max, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; max: number; rows?: number }) {
  return (
    <Field label={label} hint={`${value.length}/${max}`}>
      <textarea className="input resize-y" rows={rows} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

/** A list with add, remove and move up/down, e.g. services or gallery images. */
export function ListEditor<T>({
  label,
  items,
  onChange,
  max,
  makeItem,
  renderItem,
  addLabel = "Add item",
}: {
  label: string;
  items: T[];
  onChange: (items: T[]) => void;
  max: number;
  makeItem: () => T;
  renderItem: (item: T, update: (next: T) => void) => ReactNode;
  addLabel?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="flex items-center justify-between">
        <span className="label">{label}</span>
        <span className="text-[11px] text-slate-400">
          {items.length}/{max}
        </span>
      </p>
      {items.map((item, i) => (
        <div key={i} className="group space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">#{i + 1}</span>
            <div className="flex gap-0.5">
              <IconButton label="Move up" disabled={i === 0} onClick={() => onChange(moveItem(items, i, -1))}>
                <ArrowUp className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton label="Move down" disabled={i === items.length - 1} onClick={() => onChange(moveItem(items, i, 1))}>
                <ArrowDown className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton label="Remove" danger onClick={() => onChange(items.filter((_, j) => j !== i))}>
                <Trash2 className="h-3.5 w-3.5" />
              </IconButton>
            </div>
          </div>
          {renderItem(item, (next) => onChange(items.map((it, j) => (j === i ? next : it))))}
        </div>
      ))}
      {items.length < max && (
        <button
          type="button"
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-200 py-2.5 text-sm font-semibold text-slate-500 transition hover:border-brand-300 hover:text-brand-700"
          onClick={() => onChange([...items, makeItem()])}
        >
          <Plus className="h-4 w-4" /> {addLabel}
        </button>
      )}
    </div>
  );
}

export function IconButton({
  label,
  onClick,
  disabled,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`rounded-lg p-1.5 text-slate-500 transition hover:bg-white hover:shadow-sm disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none ${danger ? "hover:text-rose-600" : "hover:text-ink"}`}
    >
      {children}
    </button>
  );
}
