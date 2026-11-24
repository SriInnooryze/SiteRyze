"use client";

import { ArrowRight, Building2, Loader2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthLayout, FormError } from "@/components/AuthLayout";
import { api, errorMessage } from "@/lib/api";
import { useAuth, type Session } from "@/store/auth";

const TYPES = [
  { value: "B2B", title: "B2B", text: "I sell to other businesses", icon: Building2 },
  { value: "B2C", title: "B2C", text: "I sell to consumers", icon: Users },
] as const;

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuth((s) => s.setSession);
  const [type, setType] = useState<"B2B" | "B2C">("B2B");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const res = await api.post<Session>("/auth/register", {
        businessName: f.get("businessName"),
        businessType: type,
        industry: f.get("industry") || undefined,
        name: f.get("name"),
        email: f.get("email"),
        password: f.get("password"),
      });
      setSession(res.data);
      router.replace("/dashboard");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Tell us a little about your business. It takes a minute."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block space-y-1.5">
          <span className="label">Business name</span>
          <input name="businessName" required className="input" placeholder="e.g. Precision Pumps" />
        </label>

        <fieldset className="space-y-1.5">
          <legend className="label">Who are your customers?</legend>
          <div className="grid grid-cols-2 gap-3">
            {TYPES.map(({ value, title, text, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={type === value}
                onClick={() => setType(value)}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                  type === value ? "border-brand-500 bg-brand-50 ring-4 ring-brand-100" : "border-slate-200 bg-white hover:border-brand-300"
                }`}
              >
                <Icon className={`mt-0.5 h-5 w-5 ${type === value ? "text-brand-600" : "text-slate-400"}`} />
                <span>
                  <span className="block text-sm font-bold">{title}</span>
                  <span className="block text-xs text-slate-500">{text}</span>
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        <label className="block space-y-1.5">
          <span className="label">Industry (optional)</span>
          <input name="industry" className="input" placeholder="e.g. Industrial equipment, fitness" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="label">Your name</span>
            <input name="name" required className="input" autoComplete="name" />
          </label>
          <label className="block space-y-1.5">
            <span className="label">Work email</span>
            <input name="email" type="email" required className="input" autoComplete="email" />
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className="label">Password</span>
          <input name="password" type="password" required minLength={8} className="input" autoComplete="new-password" placeholder="At least 8 characters" />
        </label>
        <FormError message={error} />
        <button className="btn w-full py-3" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          {busy ? "Creating your account…" : "Create account"}
        </button>
      </form>
    </AuthLayout>
  );
}
