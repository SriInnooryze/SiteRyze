"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AppShell } from "@/components/RequireAuth";
import { api, errorMessage } from "@/lib/api";
import type { SiteDetail } from "@/lib/types";

export default function SitePage() {
  return (
    <AppShell>
      <SiteOverview />
    </AppShell>
  );
}

/** Stage 1 overview. The visual editor (edit text, images, reorder) is Stage 3. */
function SiteOverview() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const detail = useQuery({ queryKey: ["site", id], queryFn: async () => (await api.get<SiteDetail>(`/sites/${id}`)).data });
  const publish = useMutation({
    mutationFn: () => api.post(`/sites/${id}/publish`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["site", id] }),
  });

  if (detail.isLoading) return <p className="text-sm text-gray-500">Loading…</p>;
  if (detail.error) return <p className="text-sm text-red-600">{errorMessage(detail.error)}</p>;
  if (!detail.data) return null;
  const { site, draft } = detail.data;
  const upToDate = site.publishedVersionId === site.draftVersionId;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{site.name}</h1>
          <p className="text-sm text-gray-500">{site.subdomain}.siteryze.com</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/preview/${site.id}`} className="btn-outline">
            Preview draft
          </Link>
          <button className="btn" disabled={upToDate || publish.isPending} onClick={() => publish.mutate()}>
            {upToDate ? "Published" : publish.isPending ? "Publishing…" : "Publish"}
          </button>
        </div>
      </div>
      {publish.error && <p className="text-sm text-red-600">{errorMessage(publish.error)}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        {draft?.content.pages.map((page) => (
          <div key={page.slug} className="rounded-lg border bg-white p-4">
            <h2 className="font-medium">
              {page.title} <span className="text-sm text-gray-400">{page.slug}</span>
            </h2>
            <ul className="mt-2 space-y-1 text-sm">
              {page.sections.map((s) => (
                <li key={s.id} className="flex items-center justify-between">
                  <span>{s.type}</span>
                  {s.content.placeholder && <span className="rounded bg-amber-100 px-2 text-xs text-amber-800">needs your info</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
