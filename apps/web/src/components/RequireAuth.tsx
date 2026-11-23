"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api, refreshSession } from "@/lib/api";
import { useAuth } from "@/store/auth";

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

  if (!checked) return <p className="p-8 text-sm text-gray-500">Loading…</p>;
  return <>{children}</>;
}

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
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/dashboard" className="font-semibold">
            SiteRyze
          </Link>
          <div className="flex items-center gap-4 text-sm text-gray-600">
            <span>
              {business?.name} · {user?.name}
            </span>
            <button onClick={logout} className="rounded border px-2 py-1 hover:bg-gray-50">
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </RequireAuth>
  );
}
