"use client";

import { KeyRound, Loader2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { AuthLayout, FormError } from "@/components/AuthLayout";
import { api, errorMessage } from "@/lib/api";
import { useAuth, type Session } from "@/store/auth";
import { PasswordInput } from "@/components/ui/PasswordInput";

/**
 * Opened from the reset email. The token is in the URL fragment (#token=...),
 * which browsers never send to a server or in a Referer header; it is read once
 * and then removed from the address bar and history.
 */
export default function ResetPasswordPage() {
  const setSession = useAuth((s) => s.setSession);
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = new URLSearchParams(window.location.hash.slice(1)).get("token");
    window.history.replaceState(null, "", window.location.pathname);
    if (!t) {
      setState("invalid");
      return;
    }
    setToken(t);
    api
      .post<{ valid: boolean }>("/auth/reset-password/check", { token: t })
      .then((r) => setState(r.data.valid ? "ready" : "invalid"))
      .catch(() => setState("invalid"));
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password !== form.get("confirm")) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await api.post<Session>("/auth/reset-password", { token, password });
      setSession(res.data);
      // A full page load, not a client-side switch: it always lands on the dashboard,
      // even if this tab holds stale code from a dev-server reload. The refresh cookie
      // restores the session on the new page.
      window.location.assign("/dashboard");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle={state === "invalid" ? "This link can't be used any more." : "You'll be signed out on every other device, and signed in here."}
      footer={
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Back to log in
        </Link>
      }
    >
      {state === "checking" && (
        <div className="flex justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      )}
      {state === "invalid" && (
        <div className="space-y-4">
          <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <TriangleAlert className="h-5 w-5 shrink-0" />
            <p>This reset link has expired or was already used. Links work once, for 30 minutes, and only the newest one works.</p>
          </div>
          <Link href="/forgot-password" className="btn w-full py-3">
            Send me a new link
          </Link>
        </div>
      )}
      {state === "ready" && (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="label">New password</span>
            <PasswordInput name="password" required minLength={8} maxLength={128} autoComplete="new-password" autoFocus />
            <span className="text-xs text-slate-500">At least 8 characters.</span>
          </label>
          <label className="block space-y-1.5">
            <span className="label">Type it again</span>
            <PasswordInput name="confirm" required minLength={8} maxLength={128} autoComplete="new-password" />
          </label>
          <FormError message={error} />
          <button className="btn w-full py-3" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {busy ? "Saving…" : "Save new password"}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
