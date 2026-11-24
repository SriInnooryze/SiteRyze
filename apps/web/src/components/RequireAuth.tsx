"use client";

import { Loader2, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, refreshSession } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { Logo } from "./ui/Logo";

/** On a fresh page load the in-memory token is gone, so try the refresh cookie first. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const router = useRouter();
  const token = useAuth((s) => s.accessToken);
  const [checked, setChecked] = useState(Boolean(token));

  useEffect(() => {
    if (token) return;
    refreshSession()
      .then(() => setChecked(true))
      .catch(() => router.replace("/login"));
  }, [token, router]);

  if (!checked) return <FullPageSpinner />;
  return <>{children}</>;
}

export function FullPageSpinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center gap-3 text-sm text-slate-500">
      <Loader2 className="h-5 w-5 animate-spin text-brand-500" />
      {label}
    </div>
  );
}

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, business, clear } = useAuth();

  async function logout() {
    await api.post("/auth/logout").catch(() => undefined);
    clear();
    router.replace("/login");
  }

  return (
    <RequireAuth>
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/dashboard" aria-label="SiteRyze home">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold leading-tight">{business?.name}</p>
              <p className="text-xs text-slate-500">{user?.name}</p>
            </div>
            <span className="brand-gradient flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white">{initials(user?.name)}</span>
            <button onClick={logout} className="btn-ghost" title="Log out" aria-label="Log out">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">{children}</main>
    </RequireAuth>
  );
}
