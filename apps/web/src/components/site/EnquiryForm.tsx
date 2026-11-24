"use client";

import { useState, type FormEvent } from "react";

type Field = "name" | "email" | "phone" | "company" | "message";

const LABELS: Record<Field, string> = { name: "Your name", email: "Email", phone: "Phone", company: "Company", message: "Message" };
const TYPES: Partial<Record<Field, string>> = { email: "email", phone: "tel" };
const AUTOCOMPLETE: Partial<Record<Field, string>> = { name: "name", email: "email", phone: "tel", company: "organization" };

/**
 * The visitor-facing enquiry form. On the live site (`subdomain` set) it posts to
 * the public API; in the editor and preview it is shown but cannot be sent.
 */
export function EnquiryForm({ fields, buttonText, subdomain }: { fields: Field[]; buttonText: string; subdomain?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const live = Boolean(subdomain);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!live) return;
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!data.email && !data.phone) {
      setError("Please add an email or phone number so we can reply.");
      return;
    }
    setState("sending");
    setError("");
    try {
      const res = await fetch(`/api/public/sites/${subdomain}/enquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: { message?: string; issues?: { message: string }[] } } | null;
        throw new Error(body?.error?.issues?.[0]?.message ?? body?.error?.message ?? "Something went wrong. Please try again.");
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
        <span className="flex h-14 w-14 items-center justify-center rounded-full text-2xl text-white" style={{ background: "var(--accent)" }}>
          ✓
        </span>
        <p className="text-xl font-extrabold">Thank you!</p>
        <p className="text-slate-600">Your message has been sent. We will get back to you soon.</p>
      </div>
    );
  }

  const inputStyle = { borderRadius: "var(--radius-sm)" };
  const inputCls = "w-full border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-slate-400 focus:bg-white disabled:cursor-not-allowed";

  return (
    <form className="grid gap-4 bg-white p-8 @2xl:p-10" onSubmit={onSubmit} noValidate={!live}>
      {fields.map((f) => (
        <label key={f} className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-700">{LABELS[f]}</span>
          {f === "message" ? (
            <textarea name={f} rows={4} maxLength={2000} className={inputCls} style={inputStyle} disabled={!live} />
          ) : (
            <input name={f} type={TYPES[f] ?? "text"} autoComplete={AUTOCOMPLETE[f]} maxLength={f === "email" ? 200 : 120} className={inputCls} style={inputStyle} disabled={!live} />
          )}
        </label>
      ))}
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
        style={{ background: "var(--accent)", borderRadius: "var(--radius-sm)" }}
      >
        {state === "sending" ? "Sending…" : buttonText}
      </button>
      {!live && <p className="text-center text-xs text-slate-400">The form works on your published site.</p>}
    </form>
  );
}
