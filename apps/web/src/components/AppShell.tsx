"use client";

import { useQuery } from "@tanstack/react-query";
import { Bell, ChevronDown, ChevronLeft, Globe, Inbox, LayoutDashboard, LogOut, Menu, Palette, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { RequireAuth } from "./RequireAuth";
import { Logo } from "./ui/Logo";

/** The enquiry list, shared by the sidebar badge, the bell, the dashboard and the inbox. */
export const useEnquiryCounts = () =>
  useQuery({
    queryKey: ["enquiries", "all"],
    queryFn: async () => (await api.get<{ items: { readAt: string | null }[]; unreadCount: number }>("/enquiries")).data,
    refetchInterval: 60_000,
  });

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  /** Other paths that light this item up. */
  also?: string[];
}

const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

const COLLAPSE_KEY = "siteryze.sidebar.collapsed";

/** Signed-in layout in the LeadRyze style: dark teal sidebar with grouped links, white top bar. */
export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1"), []);
  useEffect(() => setMobileOpen(false), [pathname]);

  function toggle() {
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  }

  return (
    <RequireAuth>
      <div className="flex min-h-screen">
        {/* Desktop sidebar */}
        <aside className={`sticky top-0 hidden h-screen shrink-0 transition-[width] duration-200 lg:block ${collapsed ? "w-[84px]" : "w-[264px]"}`}>
          <Sidebar collapsed={collapsed} onToggle={toggle} />
        </aside>

        {/* Mobile sidebar */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button className="absolute inset-0 animate-fade-in bg-slate-900/50" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
            <aside className="relative h-full w-[264px] animate-pop-in">
              <Sidebar collapsed={false} onClose={() => setMobileOpen(false)} />
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar onMenu={() => setMobileOpen(true)} />
          <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8 sm:px-8 sm:py-10">{children}</main>
        </div>
      </div>
    </RequireAuth>
  );
}

function Sidebar({ collapsed, onToggle, onClose }: { collapsed: boolean; onToggle?: () => void; onClose?: () => void }) {
  const pathname = usePathname();
  const business = useAuth((s) => s.business);
  const unread = useEnquiryCounts().data?.unreadCount ?? 0;

  const groups: { title: string; items: NavItem[] }[] = [
    { title: "Overview", items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }] },
    { title: "Build", items: [{ href: "/websites", label: "Websites", icon: Globe, also: ["/sites"] }, { href: "/brand", label: "Brand & logo", icon: Palette }] },
    { title: "Engage", items: [{ href: "/enquiries", label: "Enquiries", icon: Inbox, badge: unread }] },
  ];

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0b3d4a] to-[#072f3a] text-white">
      <div className={`flex h-[72px] items-center border-b border-white/10 ${collapsed ? "justify-center px-2" : "justify-between px-5"}`}>
        <Link href="/dashboard" aria-label="SiteRyze home" className="min-w-0">
          {collapsed ? <Logo light iconOnly /> : <Logo light />}
        </Link>
        {onToggle && !collapsed && (
          <button onClick={onToggle} className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white" aria-label="Collapse menu" title="Collapse menu">
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        {onClose && (
          <button onClick={onClose} className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-6" aria-label="Main">
        {collapsed && onToggle && (
          <button onClick={onToggle} className="flex w-full justify-center rounded-xl py-2 text-white/60 transition hover:bg-white/10 hover:text-white" aria-label="Expand menu" title="Expand menu">
            <ChevronLeft className="h-5 w-5 rotate-180" />
          </button>
        )}
        {groups.map((g) => (
          <div key={g.title}>
            {collapsed ? (
              <div className="mx-auto mb-2 h-px w-8 bg-white/10" />
            ) : (
              <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-white/55">{g.title}</p>
            )}
            <ul className="space-y-1">
              {g.items.map(({ href, label, icon: Icon, badge, also }) => {
                const active = pathname.startsWith(href) || Boolean(also?.some((a) => pathname.startsWith(a)));
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      title={collapsed ? label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex items-center gap-3 rounded-xl py-2.5 text-[15px] font-medium transition ${collapsed ? "justify-center px-0" : "px-3"} ${
                        active ? "bg-white/10 font-semibold text-white ring-1 ring-inset ring-brand-300/25" : "text-white/75 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-brand-300" aria-hidden />}
                      <Icon className="h-5 w-5 shrink-0" strokeWidth={1.8} />
                      {!collapsed && <span className="flex-1">{label}</span>}
                      {badge ? (
                        <span className={`rounded-full bg-brand-400 px-1.5 text-center text-[11px] font-bold leading-5 text-deep ${collapsed ? "absolute right-3 top-1 min-w-4 leading-4" : "min-w-5"}`}>
                          {badge > 99 ? "99+" : badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {!collapsed && (
        <div className="border-t border-white/10 p-3">
          <div className="rounded-xl bg-white/5 px-3 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/50">Workspace</p>
            <p className="mt-1 truncate text-sm font-semibold">{business?.name}</p>
            <p className="text-xs text-white/55">{business?.type === "B2B" ? "Business customers" : "Local customers"}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const { user, clear } = useAuth();
  const unread = useEnquiryCounts().data?.unreadCount ?? 0;
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  async function logout() {
    await api.post("/auth/logout").catch(() => undefined);
    clear();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-8">
      <button onClick={onMenu} className="btn-ghost -ml-2 lg:hidden" aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </button>
      <span className="lg:hidden">
        <Logo />
      </span>

      <div className="ml-auto flex items-center gap-2 sm:gap-4">
        <Link href="/enquiries" className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-ink" aria-label={unread ? `${unread} unread enquiries` : "Enquiries"} title="Enquiries">
          <Bell className="h-5 w-5" strokeWidth={1.8} />
          {unread > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-white" />}
        </Link>
        <span className="hidden h-8 w-px bg-slate-200 sm:block" />

        <div className="relative" ref={menu}>
          <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-3 rounded-xl px-1.5 py-1 transition hover:bg-slate-50" aria-haspopup="menu" aria-expanded={open}>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-sm font-bold text-white">{initials(user?.name)}</span>
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-bold leading-tight text-ink">{user?.name}</span>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-brand-700">{user?.role === "EDITOR" ? "Editor" : "Owner"}</span>
            </span>
            <ChevronDown className={`hidden h-4 w-4 text-slate-400 transition sm:block ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <div role="menu" className="absolute right-0 mt-2 w-60 animate-pop-in rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
              <div className="border-b border-slate-100 px-3 pb-3 pt-1">
                <p className="truncate text-sm font-semibold">{user?.name}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
              <button role="menuitem" onClick={logout} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                <LogOut className="h-4 w-4" /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
