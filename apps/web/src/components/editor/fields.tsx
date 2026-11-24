"use client";

import { moveItem } from "@siteryze/shared";
import type { ReactNode } from "react";

/** Small form building blocks shared by every section form. */

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-gray-700">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export function TextInput({
  label,
  value,
  onChange,
  max,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  hint?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      <input className="input" value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  max,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
  rows?: number;
}) {
  return (
    <Field label={label} hint={`${value.length}/${max}`}>
      <textarea className="input" rows={rows} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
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
      <span className="text-xs font-medium text-gray-700">
        {label} ({items.length}/{max})
      </span>
      {items.map((item, i) => (
        <div key={i} className="space-y-2 rounded border bg-gray-50 p-2">
          {renderItem(item, (next) => onChange(items.map((it, j) => (j === i ? next : it))))}
          <div className="flex gap-1 text-xs">
            <IconButton label="Move up" disabled={i === 0} onClick={() => onChange(moveItem(items, i, -1))}>
              ↑
            </IconButton>
            <IconButton label="Move down" disabled={i === items.length - 1} onClick={() => onChange(moveItem(items, i, 1))}>
              ↓
            </IconButton>
            <IconButton label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}>
              Remove
            </IconButton>
          </div>
        </div>
      ))}
      {items.length < max && (
        <button type="button" className="btn-outline w-full py-1" onClick={() => onChange([...items, makeItem()])}>
          + {addLabel}
        </button>
      )}
    </div>
  );
}

export function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="rounded border bg-white px-2 py-0.5 hover:bg-gray-100 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
