"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { NewSiteDialog } from "@/components/dashboard/NewSiteDialog";
import { SitesGrid, useSites } from "@/components/dashboard/SitesGrid";
import { AppShell } from "@/components/RequireAuth";

export default function WebsitesPage() {
  return (
    <AppShell>
      <Websites />
    </AppShell>
  );
}

function Websites() {
  const sites = useSites();
  const [creating, setCreating] = useState(false);
  const count = sites.data?.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Build</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.02em]">Websites</h1>
          <p className="mt-1 text-slate-500">{count === undefined ? "Create a site from a layout, make it yours in the editor, and publish when it's ready." : `${count} site${count === 1 ? "" : "s"}. Create a site from a layout, make it yours, and publish when it's ready.`}</p>
        </div>
        <button onClick={() => setCreating(true)} className="btn shrink-0 self-start whitespace-nowrap px-5 py-3 sm:self-auto">
          <Plus className="h-4 w-4" /> New website
        </button>
      </div>
      <SitesGrid sites={sites.data} loading={sites.isLoading} onCreate={() => setCreating(true)} />
      {creating && <NewSiteDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
