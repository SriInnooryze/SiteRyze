"use client";

import { checkAnswers, type FormField } from "@siteryze/shared";
import { useState, type CSSProperties, type FormEvent } from "react";

const INPUT_TYPES: Partial<Record<FormField["type"], string>> = { email: "email", phone: "tel", number: "number", date: "date", text: "text" };
const AUTOCOMPLETE: Record<string, string> = { name: "name", email: "email", phone: "tel", company: "organization" };

/**
 * The visitor-facing enquiry form, built from the owner's field list. On the live
 * site (`subdomain` set) it posts to the public API, which re-checks every answer;
 * in the editor and preview it is shown but cannot be sent.
 */
export function EnquiryForm({ formId, fields, buttonText, subdomain }: { formId: string; fields: FormField[]; buttonText: string; subdomain?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const live = Boolean(subdomain);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!live) return;
    const data = new FormData(e.currentTarget);
    const values: Record<string, string | boolean> = {};
    for (const f of fields) values[f.id] = f.type === "checkbox" ? data.get(f.id) === "on" : String(data.get(f.id) ?? "");

    // Same check the server runs, for instant feedback.
    const local = checkAnswers(fields, values);
    setFieldErrors(local.errors);
    if (!local.ok) {
      setError("Please check the highlighted fields.");
      return;
    }

    setState("sending");
    setError("");
    try {
      const res = await fetch(`/api/public/sites/${subdomain}/enquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formId, values, website: String(data.get("website") ?? "") }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string; issues?: { path: string; message: string }[] } } | null;
        if (body?.error?.issues) setFieldErrors(Object.fromEntries(body.error.issues.map((i) => [i.path, i.message])));
        throw new Error(body?.error?.message ?? "Something went wrong. Please try again.");
      }
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 bg-white p-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full text-2xl text-white" style={{ background: "var(--accent-ink)" }}>
          ✓
        </span>
        <p className="text-xl font-extrabold">Thank you!</p>
        <p className="text-slate-600">Your message has been sent. We will get back to you soon.</p>
      </div>
    );
  }

  const radius: CSSProperties = { borderRadius: "var(--radius-sm)" };
  const inputCls = (id: string) =>
    `w-full border bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:bg-white disabled:cursor-not-allowed ${fieldErrors[id] ? "border-rose-400" : "border-slate-200"}`;

  return (
    // method="post": if someone submits before the page's JavaScript loads, the browser
    // must not put their name, email or phone into the address bar (a GET would).
    <form method="post" className="grid gap-4 bg-white p-8 @2xl:p-10" onSubmit={onSubmit} noValidate>
      {fields.map((f) => {
        const describedBy = fieldErrors[f.id] ? `${f.id}-error` : f.hint ? `${f.id}-hint` : undefined;
        const label = (
          <>
            {f.label}
            {f.required && <span className="ml-0.5 text-rose-700" aria-hidden>*</span>}
          </>
        );
        return (
          <div key={f.id} className="space-y-1.5">
            {f.type === "checkbox" ? (
              <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold text-slate-700">
                <input name={f.id} type="checkbox" className="mt-0.5 h-4 w-4" disabled={!live} aria-describedby={describedBy} aria-required={f.required || undefined} />
                <span>{label}</span>
              </label>
            ) : (
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-slate-700">{label}</span>
                {f.type === "textarea" ? (
                  <textarea name={f.id} rows={4} maxLength={2000} className={inputCls(f.id)} style={radius} disabled={!live} aria-describedby={describedBy} aria-required={f.required || undefined} aria-invalid={Boolean(fieldErrors[f.id])} />
                ) : f.type === "select" ? (
                  <select name={f.id} defaultValue="" className={inputCls(f.id)} style={radius} disabled={!live} aria-describedby={describedBy} aria-required={f.required || undefined} aria-invalid={Boolean(fieldErrors[f.id])}>
                    <option value="" disabled>
                      Choose…
                    </option>
                    {(f.options ?? []).filter(Boolean).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={f.id}
                    type={INPUT_TYPES[f.type] ?? "text"}
                    autoComplete={AUTOCOMPLETE[f.id]}
                    maxLength={200}
                    className={inputCls(f.id)}
                    style={radius}
                    disabled={!live}
                    aria-describedby={describedBy} aria-required={f.required || undefined}
                    aria-invalid={Boolean(fieldErrors[f.id])}
                  />
                )}
              </label>
            )}
            {fieldErrors[f.id] ? (
              <p id={`${f.id}-error`} className="text-xs font-semibold text-rose-600">
                {fieldErrors[f.id]}
              </p>
            ) : (
              f.hint && (
                <p id={`${f.id}-hint`} className="text-xs text-slate-500">
                  {f.hint}
                </p>
              )
            )}
          </div>
        );
      })}
      {/* Honeypot: hidden from people, bots fill it in and get ignored. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!live || state === "sending"}
        className="mt-2 inline-flex w-full items-center justify-center px-6 py-3.5 font-bold text-white shadow-lg transition hover:brightness-110 disabled:cursor-default"
        style={{ background: "var(--accent-ink)", borderRadius: "var(--radius-sm)" }}
      >
        {state === "sending" ? "Sending…" : buttonText}
      </button>
      {!live && <p className="text-center text-xs text-slate-400">The form works on your published site.</p>}
    </form>
  );
}
