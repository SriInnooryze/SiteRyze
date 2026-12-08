"use client";

import { Loader2, MailCheck, Send } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthLayout, FormError } from "@/components/AuthLayout";
import { api, errorMessage } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setBusy(true);
    setError("");
    try {
      await api.post("/auth/forgot-password", { email });
      setSentTo(email);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your sign-in email and we'll send you a link to choose a new one."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Back to log in
          </Link>
        </>
      }
    >
      {sentTo ? (
        <div className="space-y-4" role="status">
          <div className="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <MailCheck className="h-5 w-5 shrink-0" />
            <p>
              If <strong>{sentTo}</strong> has a SiteRyze account, a reset link is on its way. It works once and expires in 30 minutes. Check your spam folder if
              it doesn't arrive in a few minutes.
            </p>
          </div>
          <button type="button" className="btn-outline w-full" onClick={() => setSentTo("")}>
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="label">Work email</span>
            <input name="email" type="email" required className="input" autoComplete="email" placeholder="you@company.com" autoFocus />
          </label>
          <FormError message={error} />
          <button className="btn w-full py-3" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {busy ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
