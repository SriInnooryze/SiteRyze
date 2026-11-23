"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import { useAuth, type Session } from "@/store/auth";

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuth((s) => s.setSession);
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
        businessType: f.get("businessType"),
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
    <main className="mx-auto mt-16 max-w-md rounded-lg border bg-white p-8">
      <h1 className="mb-6 text-xl font-semibold">Create your SiteRyze account</h1>
      <form onSubmit={onSubmit} className="space-y-4">
        <input name="businessName" required placeholder="Business name" className="input" />
        <div className="flex gap-3">
          <select name="businessType" className="input" defaultValue="B2B">
            <option value="B2B">B2B (sell to businesses)</option>
            <option value="B2C">B2C (sell to consumers)</option>
          </select>
          <input name="industry" placeholder="Industry (optional)" className="input" />
        </div>
        <input name="name" required placeholder="Your name" className="input" autoComplete="name" />
        <input name="email" type="email" required placeholder="Email" className="input" autoComplete="email" />
        <input name="password" type="password" required minLength={8} placeholder="Password (8+ characters)" className="input" autoComplete="new-password" />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn w-full" disabled={busy}>
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="mt-4 text-sm text-gray-600">
        Already have an account?{" "}
        <Link href="/login" className="underline">
          Log in
        </Link>
      </p>
    </main>
  );
}
