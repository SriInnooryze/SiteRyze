"use client";

import { FIELD_TYPE_LABELS, FIELD_TYPES, MAX_FORM_FIELDS, newFieldId, type FieldType, type FormField } from "@siteryze/shared";
import { AlertCircle, CalendarDays, CheckSquare, ChevronDown, Hash, Mail, Phone, Plus, Type, AlignLeft, ListChecks } from "lucide-react";
import { ListEditor, TextArea, TextInput } from "./fields";

const TYPE_ICONS: Record<FieldType, typeof Type> = {
  text: Type,
  textarea: AlignLeft,
  email: Mail,
  phone: Phone,
  number: Hash,
  date: CalendarDays,
  select: ListChecks,
  checkbox: CheckSquare,
};

/** One-click additions for the fields most forms need. */
const QUICK_ADD: { label: string; type: FieldType }[] = [
  { label: "Email", type: "email" },
  { label: "Phone", type: "phone" },
  { label: "Message", type: "textarea" },
  { label: "Preferred date", type: "date" },
];

/**
 * The enquiry form builder: add, remove, reorder fields and choose each one's type.
 * Changing a field's label later does not break old enquiries: each one keeps the
 * label it was sent with.
 */
export function FormFieldsEditor({ fields, onChange }: { fields: FormField[]; onChange: (fields: FormField[]) => void }) {
  const ids = fields.map((f) => f.id);
  const hasContact = fields.some((f) => f.type === "email" || f.type === "phone");
  const add = (label: string, type: FieldType) => onChange([...fields, { id: newFieldId(ids), label, type, required: false, ...(type === "select" ? { options: ["Option 1"] } : {}) }]);

  return (
    <div className="space-y-3">
      {!hasContact && (
        <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Add an Email or Phone field, or nobody can reply to enquiries.
        </p>
      )}

      <ListEditor
        label="Form fields"
        items={fields}
        max={MAX_FORM_FIELDS}
        addLabel="Add a field"
        makeItem={(): FormField => ({ id: newFieldId(ids), label: "New field", type: "text", required: false })}
        onChange={onChange}
        renderItem={(f, set) => <FieldEditor field={f} onChange={set} />}
      />

      {fields.length < MAX_FORM_FIELDS && (
        <div>
          <p className="label mb-1.5">Quick add</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_ADD.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => add(q.label, q.type)}
                className="flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
              >
                <Plus className="h-3 w-3" /> {q.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function FieldEditor({ field, onChange }: { field: FormField; onChange: (f: FormField) => void }) {
  const Icon = TYPE_ICONS[field.type];
  return (
    <div className="space-y-3">
      <TextInput label="Label" value={field.label} max={80} onChange={(label) => onChange({ ...field, label })} />

      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <label className="block space-y-1.5">
          <span className="label">Type</span>
          <span className="relative block">
            <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              className="input appearance-none pl-9 pr-8"
              value={field.type}
              onChange={(e) => {
                const type = e.target.value as FieldType;
                // Dropdowns need options; other types drop them.
                const { options, ...rest } = field;
                onChange(type === "select" ? { ...rest, type, options: options?.length ? options : ["Option 1"] } : { ...rest, type });
              }}
            >
              {FIELD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {FIELD_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </span>
        </label>
        <label className="flex h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold">
          <input type="checkbox" checked={field.required} onChange={(e) => onChange({ ...field, required: e.target.checked })} />
          Required
        </label>
      </div>

      {field.type === "select" && (
        <TextArea
          label="Dropdown options (one per line)"
          value={(field.options ?? []).join("\n")}
          max={20 * 61}
          rows={3}
          onChange={(v) =>
            onChange({
              ...field,
              options: v
                .split("\n")
                .map((o) => o.slice(0, 60))
                .slice(0, 20),
            })
          }
        />
      )}

      <TextInput label="Hint (optional)" value={field.hint ?? ""} max={120} onChange={(hint) => onChange({ ...field, hint: hint || undefined })} />
    </div>
  );
}
