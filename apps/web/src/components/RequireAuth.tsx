"use client";

import { useQuery } from "@tanstack/react-query";
import { Inbox, LayoutDashboard, Loader2, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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

/** Websites / Enquiries tabs, with the unread enquiry count. */
function MainNav() {
  const pathname = usePathname();
  const enquiries = useQuery({
    queryKey: ["enquiries"],
    queryFn: async () => (await api.get<{ unreadCount: number }>("/enquiries")).data,
    refetchInterval: 60_000,
  });
  const unread = enquiries.data?.unreadCount ?? 0;
  const tabs = [
    { href: "/dashboard", label: "Websites", icon: LayoutDashboard },
    { href: "/enquiries", label: "Enquiries", icon: Inbox, badge: unread },
  ];
  return (
    <nav className="mr-auto ml-6 hidden items-center gap-1 sm:flex" aria-label="Main">
      {tabs.map(({ href, label, icon: Icon, badge }) => {
        const active = pathname.startsWith(href);
        return (
          <Link key={href} href={href} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100 hover:text-ink"}`}>
            <Icon className="h-4 w-4" />
            {label}
            {badge ? <span className="brand-gradient min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-5 text-white">{badge > 99 ? "99+" : badge}</span> : null}
          </Link>
        );
      })}
    </nav>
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
          <MainNav />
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
