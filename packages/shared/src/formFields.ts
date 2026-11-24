import { z } from "zod";

/**
 * Enquiry form fields. Owners add, remove, reorder and type their own fields.
 * The same definitions drive the editor, the live form and the server-side check
 * of every submission, so what the owner sets up is exactly what gets enforced.
 */

export const FIELD_TYPES = ["text", "textarea", "email", "phone", "number", "date", "select", "checkbox"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: "Short text",
  textarea: "Long text",
  email: "Email",
  phone: "Phone",
  number: "Number",
  date: "Date",
  select: "Dropdown",
  checkbox: "Checkbox (yes/no)",
};

export const MAX_FORM_FIELDS = 15;

export const formFieldSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_-]{1,40}$/),
    label: z.string().trim().min(1, "Can't be empty").max(80),
    type: z.enum(FIELD_TYPES),
    required: z.boolean(),
    /** Dropdown choices. */
    options: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
    /** Small help text under the field. */
    hint: z.string().trim().max(120).optional(),
  })
  .superRefine((f, ctx) => {
    if (f.type === "select" && (f.options?.length ?? 0) === 0) {
      ctx.addIssue({ code: "custom", message: "Add at least one dropdown option", path: ["options"] });
    }
  });

export type FormField = z.infer<typeof formFieldSchema>;

/** Forms saved before custom fields used plain names like "email"; these are their new equivalents. */
const LEGACY: Record<string, Omit<FormField, "id">> = {
  name: { label: "Your name", type: "text", required: false },
  email: { label: "Email", type: "email", required: false },
  phone: { label: "Phone", type: "phone", required: false },
  company: { label: "Company", type: "text", required: false },
  message: { label: "Message", type: "textarea", required: false },
};

/** Converts old string fields to field objects; leaves new ones unchanged. */
export function normalizeFields(fields: unknown): unknown {
  if (!Array.isArray(fields)) return fields;
  return fields.map((f) => (typeof f === "string" && LEGACY[f] ? { id: f, ...LEGACY[f] } : f));
}

export const formFieldsSchema = z.preprocess(
  normalizeFields,
  z
    .array(formFieldSchema)
    .min(1, "A form needs at least one field")
    .max(MAX_FORM_FIELDS, `A form can have up to ${MAX_FORM_FIELDS} fields`)
    .refine((fs) => fs.some((f) => f.type === "email" || f.type === "phone"), "Keep an email or phone field, or nobody can reply")
    .refine((fs) => new Set(fs.map((f) => f.id)).size === fs.length, "Two fields have the same id"),
);

/** The starter contact fields for a new form. */
export function defaultFormFields(): FormField[] {
  return (["name", "email", "phone", "message"] as const).map((id) => ({ id, ...LEGACY[id], required: id === "email" }));
}

/** A unique id for a new field: "field-k3f9a2". */
export function newFieldId(taken: string[]): string {
  let id = "";
  do id = `field-${Math.random().toString(36).slice(2, 8)}`;
  while (taken.includes(id));
  return id;
}

/* ---------- Checking a submission ---------- */

export type FieldValue = string | boolean;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[0-9+()\-.\s]{4,30}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks visitor answers against the owner's field definitions.
 * Used by the API (authoritative) and the live form (instant feedback).
 * Returns cleaned values or a message per field.
 */
export function checkAnswers(fields: FormField[], raw: Record<string, unknown>) {
  const values: Record<string, FieldValue> = {};
  const errors: Record<string, string> = {};

  for (const f of fields) {
    const input = raw[f.id];
    if (f.type === "checkbox") {
      const checked = input === true || input === "true" || input === "on";
      if (f.required && !checked) errors[f.id] = "Please tick this box";
      values[f.id] = checked;
      continue;
    }
    const v = typeof input === "string" ? input.trim() : "";
    if (!v) {
      if (f.required) errors[f.id] = "This is required";
      continue;
    }
    const max = f.type === "textarea" ? 2000 : 200;
    if (v.length > max) errors[f.id] = `Keep this under ${max} characters`;
    else if (f.type === "email" && !EMAIL.test(v)) errors[f.id] = "Enter a valid email address";
    else if (f.type === "phone" && !PHONE.test(v)) errors[f.id] = "Enter a valid phone number";
    else if (f.type === "number" && !Number.isFinite(Number(v))) errors[f.id] = "Enter a number";
    else if (f.type === "date" && (!DATE.test(v) || Number.isNaN(Date.parse(v)))) errors[f.id] = "Enter a valid date";
    else if (f.type === "select" && !(f.options ?? []).includes(v)) errors[f.id] = "Choose one of the options";
    values[f.id] = f.type === "email" ? v.toLowerCase() : v;
  }

  // Someone has to be able to reply.
  const contact = fields.filter((f) => f.type === "email" || f.type === "phone");
  if (contact.length && !contact.some((f) => values[f.id]) && Object.keys(errors).length === 0) {
    errors[contact[0].id] = "Add an email or phone number so we can reply";
  }

  return { values, errors, ok: Object.keys(errors).length === 0 };
}
