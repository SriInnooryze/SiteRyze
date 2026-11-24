"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { LogoCard } from "@/components/LogoCard";
import { AppShell } from "@/components/RequireAuth";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/store/auth";

interface SiteSummary {
  id: string;
  name: string;
  subdomain: string;
  layoutKey: string;
  publishedVersionId: string | null;
  updatedAt: string;
}
interface LayoutSummary {
  key: string;
  name: string;
  type: "B2B" | "B2C";
  description: string;
  pages: string[];
}

export default function DashboardPage() {
  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}

function Dashboard() {
  const qc = useQueryClient();
  const sites = useQuery({ queryKey: ["sites"], queryFn: async () => (await api.get<SiteSummary[]>("/sites")).data });
  const layouts = useQuery({ queryKey: ["layouts"], queryFn: async () => (await api.get<LayoutSummary[]>("/layouts")).data });
  const [error, setError] = useState("");
  const businessType = useAuth((s) => s.business?.type);
  // Suggest the first layout that matches the business type (B2B or B2C).
  const defaultLayout = (layouts.data?.find((l) => l.type === businessType) ?? layouts.data?.[0])?.key;

  const create = useMutation({
    mutationFn: (body: { name: string; subdomain: string; layoutKey: string }) => api.post("/sites", body),
    onSuccess: () => {
      setError("");
      qc.invalidateQueries({ queryKey: ["sites"] });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    create.mutate({ name: String(f.get("name")), subdomain: String(f.get("subdomain")), layoutKey: String(f.get("layoutKey")) });
  }

  return (
    <div className="space-y-10">
      <section>
        <h1 className="mb-4 text-2xl font-semibold">Your sites</h1>
        {sites.isLoading && <p className="text-sm text-gray-500">Loading…</p>}
        {sites.data?.length === 0 && <p className="text-sm text-gray-500">No sites yet. Create one below.</p>}
        <ul className="divide-y rounded-lg border bg-white">
          {sites.data?.map((s) => (
            <li key={s.id} className="flex items-center justify-between p-4">
              <div>
                <Link href={`/sites/${s.id}`} className="font-medium hover:underline">
                  {s.name}
                </Link>
                <p className="text-sm text-gray-500">
                  {s.subdomain}.siteryze.com · {s.layoutKey} · {s.publishedVersionId ? "Published" : "Draft only"}
                </p>
              </div>
              <div className="flex gap-2">
                <Link href={`/preview/${s.id}`} className="btn-outline">
                  Preview
                </Link>
                <Link href={`/sites/${s.id}`} className="btn">
                  Edit
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <LogoCard />

      <section className="rounded-lg border bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold">Create a site</h2>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="flex gap-3">
            <input name="name" required placeholder="Site name" className="input" />
            <input name="subdomain" required placeholder="subdomain (e.g. precision-pumps)" className="input" />
          </div>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            {layouts.data?.map((l) => (
              <label key={l.key} className="flex cursor-pointer gap-3 rounded border p-3 has-[:checked]:border-gray-900">
                <input type="radio" name="layoutKey" value={l.key} required defaultChecked={l.key === defaultLayout} />
                <span>
                  <span className="font-medium">{l.name}</span> <span className="text-xs text-gray-500">{l.type}</span>
                  <span className="block text-sm text-gray-600">{l.description}</span>
                  <span className="block text-xs text-gray-500">Pages: {l.pages.join(", ")}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="btn" disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Create site"}
          </button>
        </form>
      </section>
    </div>
  );
}
