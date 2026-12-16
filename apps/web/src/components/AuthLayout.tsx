import { LayoutTemplate, PenLine, Rocket } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "./ui/Logo";

const POINTS = [
  { icon: LayoutTemplate, title: "Made for your industry", text: "Layouts for B2B and B2C businesses" },
  { icon: PenLine, title: "Edit without code", text: "Change text, photos and colours yourself" },
  { icon: Rocket, title: "Publish when ready", text: "Nothing goes live until you approve it" },
];

/** Same shape as LeadRyze's sign-in: the product story on the left, the form in a card on the right. */
export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="min-h-screen bg-[radial-gradient(60rem_40rem_at_0%_0%,theme(colors.brand.50),transparent_60%),radial-gradient(40rem_30rem_at_100%_100%,theme(colors.brand.50),transparent_60%)]">
      <div className="mx-auto grid min-h-screen max-w-7xl items-center gap-10 px-6 py-10 lg:grid-cols-[1.15fr_1fr] lg:px-12">
        <aside className="hidden lg:block">
          <Logo size="lg" tagline />
          <p className="mt-12">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/70 px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand-700">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-600" /> Website builder for growing businesses
            </span>
          </p>
          <h2 className="mt-5 text-5xl font-extrabold leading-[1.05] tracking-[-0.03em] text-ink">
            Your business online,
            <br />
            <span className="text-brand-600">built your way.</span>
          </h2>
          <p className="mt-5 max-w-lg text-lg text-slate-600">
            Answer a few questions, get a first draft written from your own facts, then edit and publish it yourself.
          </p>
          <ul className="mt-10 grid max-w-2xl grid-cols-3 divide-x divide-slate-200">
            {POINTS.map(({ icon: Icon, title: t, text }) => (
              <li key={t} className="flex gap-3 px-4 first:pl-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-600 shadow-card">
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-ink">{t}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-slate-500">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-12 text-sm text-slate-500">
            Part of the InnooRyze family, with <span className="font-semibold text-slate-700">LeadRyze</span> CRM.
          </p>
        </aside>

        <main className="mx-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 shadow-card sm:p-9">
          <div className="mb-8 lg:hidden">
            <Logo size="lg" tagline />
          </div>
          <h1 className="text-[1.75rem] font-bold tracking-tight">{title}</h1>
          <span className="mt-2 block h-1 w-14 rounded-full bg-brand-500" />
          <p className="mt-3 text-slate-600">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-sm text-slate-600">{footer}</p>
        </main>
      </div>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{message}</p>;
}
