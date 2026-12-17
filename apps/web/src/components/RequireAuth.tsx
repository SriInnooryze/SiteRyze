"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { refreshSession } from "@/lib/api";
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

export { AppShell } from "./AppShell";
