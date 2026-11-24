"use client";

import type { Theme } from "@siteryze/shared";
import { Field } from "./fields";

export function ThemePanel({ theme, onChange }: { theme: Theme; onChange: (next: Theme) => void }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Main colour">
          <input type="color" className="h-9 w-full cursor-pointer rounded border" value={theme.primary} onChange={(e) => onChange({ ...theme, primary: e.target.value })} />
        </Field>
        <Field label="Button colour">
          <input type="color" className="h-9 w-full cursor-pointer rounded border" value={theme.accent} onChange={(e) => onChange({ ...theme, accent: e.target.value })} />
        </Field>
        <Field label="Font">
          <select className="input py-1" value={theme.font} onChange={(e) => onChange({ ...theme, font: e.target.value as Theme["font"] })}>
            <option value="sans">Modern</option>
            <option value="serif">Classic</option>
          </select>
        </Field>
        <Field label="Corners">
          <select className="input py-1" value={theme.corners} onChange={(e) => onChange({ ...theme, corners: e.target.value as Theme["corners"] })}>
            <option value="rounded">Rounded</option>
            <option value="square">Square</option>
          </select>
        </Field>
      </div>
    </div>
  );
}
