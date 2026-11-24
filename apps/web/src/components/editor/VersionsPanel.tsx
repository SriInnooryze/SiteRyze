"use client";

import type { SiteContent } from "@siteryze/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";

interface VersionRow {
  id: string;
  status: "DRAFT" | "PUBLISHED";
  createdAt: string;
}

/** Every save is a version. Restoring loads it into the editor; it becomes a new draft when saved. */
export function VersionsPanel({
  siteId,
  draftVersionId,
  publishedVersionId,
  onRestore,
}: {
  siteId: string;
  draftVersionId: string | null;
  publishedVersionId: string | null;
  onRestore: (content: SiteContent) => void;
}) {
  const [error, setError] = useState("");
  const versions = useQuery({
    queryKey: ["versions", siteId],
    queryFn: async () => (await api.get<VersionRow[]>(`/sites/${siteId}/versions`)).data,
  });

  async function restore(id: string) {
    try {
      setError("");
      const res = await api.get<{ content: SiteContent }>(`/sites/${siteId}/versions/${id}`);
      onRestore(res.data.content);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="space-y-1">
      <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
        {versions.data?.map((v) => (
          <li key={v.id} className="flex items-center justify-between gap-2 rounded px-1 py-0.5 hover:bg-gray-50">
            <span>
              {new Date(v.createdAt).toLocaleString()}
              {v.id === publishedVersionId && <span className="ml-1 rounded bg-green-100 px-1 text-green-800">live</span>}
              {v.id === draftVersionId && <span className="ml-1 rounded bg-gray-200 px-1">current</span>}
            </span>
            {v.id !== draftVersionId && (
              <button type="button" className="underline" onClick={() => restore(v.id)}>
                Restore
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
