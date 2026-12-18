"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthLayout, FormError } from "@/components/AuthLayout";
import { api, errorMessage } from "@/lib/api";
import { useAuth, type Session } from "@/store/auth";
import { PasswordInput } from "@/components/ui/PasswordInput";

export default function LoginPage() {
  const setSession = useAuth((s) => s.setSession);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await api.post<Session>("/auth/login", { email: form.get("email"), password: form.get("password") });
      setSession(res.data);
      // A full page load, not a client-side switch: it always lands on the dashboard,
      // even if this tab holds stale code from a dev-server reload. The refresh cookie
      // restores the session on the new page.
      window.location.assign("/dashboard");
    } catch (err) {
      setError(errorMessage(err));
      // Only on failure: on success the spinner stays until the dashboard loads.
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to edit and publish your website."
      footer={
        <>
          New to SiteRyze?{" "}
          <Link href="/register" className="font-semibold text-brand-700 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="label">Work email</span>
          <input name="email" type="email" required className="input" autoComplete="email" placeholder="you@company.com" />
        </label>
        <label className="block space-y-1.5">
          <span className="flex items-center justify-between">
            <span className="label">Password</span>
            <Link href="/forgot-password" className="text-xs font-semibold text-brand-700 hover:underline">
              Forgot password?
            </Link>
          </span>
          <PasswordInput name="password" required autoComplete="current-password" />
        </label>
        <FormError message={error} />
        <button className="btn w-full py-3" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {busy ? "Logging in…" : "Log in"}
        </button>
      </form>
    </AuthLayout>
  );
}
