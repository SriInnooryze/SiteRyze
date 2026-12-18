"use client";

import { ArrowLeft, ArrowRight, Building2, Check, Loader2, Users } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthLayout, FormError } from "@/components/AuthLayout";
import { api, errorMessage } from "@/lib/api";
import { useAuth, type Session } from "@/store/auth";
import { PasswordInput } from "@/components/ui/PasswordInput";

const TYPES = [
  { value: "B2B", title: "B2B", text: "I sell to other businesses", icon: Building2 },
  { value: "B2C", title: "B2C", text: "I sell to consumers", icon: Users },
] as const;

const STEPS = ["Your business", "Your login"] as const;

export default function RegisterPage() {
  const setSession = useAuth((s) => s.setSession);
  const [step, setStep] = useState<0 | 1>(0);
  const [business, setBusiness] = useState({ name: "", type: "B2B" as "B2B" | "B2C", industry: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function next(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setStep(1);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await api.post<Session>("/auth/register", {
        businessName: business.name.trim(),
        businessType: business.type,
        industry: business.industry.trim() || undefined,
        name: f.get("name"),
        email: f.get("email"),
        password: f.get("password"),
      });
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
      title={step === 0 ? "Create your account" : "Set up your login"}
      subtitle={step === 0 ? "Tell us a little about your business. It takes a minute." : "You'll use these details to sign in to SiteRyze."}
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      {/* Step indicator */}
      <ol className="mb-6 grid grid-cols-2 gap-3" aria-label="Sign-up steps">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={step === i ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full transition ${i <= step ? "bg-brand-500" : "bg-slate-200"}`} />
            <span className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${i === step ? "text-brand-700" : i < step ? "text-slate-600" : "text-slate-400"}`}>
              {i < step ? <Check className="h-3.5 w-3.5 text-brand-600" /> : <span>{i + 1}.</span>}
              {label}
            </span>
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <form key="business" onSubmit={next} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="label">Business name</span>
            <input
              required
              autoFocus
              className="input"
              placeholder="e.g. Precision Pumps"
              value={business.name}
              onChange={(e) => setBusiness((b) => ({ ...b, name: e.target.value }))}
            />
          </label>

          <fieldset className="space-y-1.5">
            <legend className="label">Who are your customers?</legend>
            <div className="grid grid-cols-2 gap-3">
              {TYPES.map(({ value, title, text, icon: Icon }) => {
                const on = business.type === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setBusiness((b) => ({ ...b, type: value }))}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${on ? "border-brand-500 bg-brand-50 ring-4 ring-brand-100" : "border-slate-200 bg-white hover:border-brand-300"}`}
                  >
                    <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${on ? "text-brand-700" : "text-slate-400"}`} />
                    <span>
                      <span className="block text-sm font-bold">{title}</span>
                      <span className="block text-xs text-slate-500">{text}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="block space-y-1.5">
            <span className="label">Industry (optional)</span>
            <input
              className="input"
              placeholder="e.g. Industrial equipment, fitness"
              value={business.industry}
              onChange={(e) => setBusiness((b) => ({ ...b, industry: e.target.value }))}
            />
          </label>

          <button className="btn w-full py-3">
            Continue <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      ) : (
        <form key="login" onSubmit={onSubmit} className="space-y-4">
          {/* What was entered in step 1, with a way back */}
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-700 shadow-sm">
              {business.type === "B2B" ? <Building2 className="h-4 w-4" /> : <Users className="h-4 w-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{business.name}</span>
              <span className="block truncate text-xs text-slate-500">
                {business.type}
                {business.industry.trim() ? ` · ${business.industry.trim()}` : ""}
              </span>
            </span>
            <button type="button" onClick={() => setStep(0)} className="btn-ghost btn-sm shrink-0">
              Change
            </button>
          </div>

          <label className="block space-y-1.5">
            <span className="label">Your name</span>
            <input name="name" required autoFocus className="input" autoComplete="name" />
          </label>
          <label className="block space-y-1.5">
            <span className="label">Work email</span>
            <input name="email" type="email" required className="input" autoComplete="email" placeholder="you@company.com" />
          </label>
          <label className="block space-y-1.5">
            <span className="label">Password</span>
            <PasswordInput name="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" />
          </label>
          <FormError message={error} />
          <div className="flex gap-3">
            <button type="button" onClick={() => setStep(0)} className="btn-outline py-3" aria-label="Back to your business">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <button className="btn flex-1 py-3" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              {busy ? "Creating your account…" : "Create account"}
            </button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
