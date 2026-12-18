"use client";

import { LogoCard } from "@/components/LogoCard";
import { AppShell } from "@/components/RequireAuth";

export default function BrandPage() {
  return (
    <AppShell>
      <div className="max-w-3xl space-y-6">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Build</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.02em]">Brand &amp; logo</h1>
          <p className="mt-1 text-slate-500">Your logo belongs to the business, so it appears on every one of your websites. Colours and fonts are set per site in the editor.</p>
        </div>
        <LogoCard />
      </div>
    </AppShell>
  );
}
