"use client";

import type { SiteContent } from "@siteryze/shared";
import { useQuery } from "@tanstack/react-query";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { toast } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";

interface VersionRow {
  id: string;
  status: "DRAFT" | "PUBLISHED";
  createdAt: string;
  /** Set when the owner approved this version in "Review and publish". */
  approvedAt: string | null;
  approvedBy: string | null;
}

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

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
  const versions = useQuery({
    queryKey: ["versions", siteId],
    queryFn: async () => (await api.get<VersionRow[]>(`/sites/${siteId}/versions`)).data,
  });

  async function restore(id: string) {
    try {
      const res = await api.get<{ content: SiteContent }>(`/sites/${siteId}/versions/${id}`);
      onRestore(res.data.content);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <div>
      <p className="mb-4 text-xs text-slate-500">Every save is kept. Restore one to load it into the editor, then save to keep it.</p>
      <ol className="relative space-y-1 border-l-2 border-slate-100 pl-4">
        {versions.data?.map((v) => {
          const current = v.id === draftVersionId;
          const live = v.id === publishedVersionId;
          return (
            <li key={v.id} className="group relative rounded-xl p-2 hover:bg-slate-50">
              <span className={`absolute -left-[23px] top-3.5 h-3 w-3 rounded-full border-2 border-white ${live ? "bg-emerald-500" : current ? "bg-brand-500" : "bg-slate-300"}`} />
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold">{when(v.createdAt)}</p>
                  <p className="mt-0.5 flex gap-1">
                    {live && <span className="badge-live">Live</span>}
                    {current && <span className="badge-brand">Current draft</span>}
                  </p>
                  {v.approvedAt && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <ShieldCheck className="h-3 w-3 text-emerald-600" /> Approved by {v.approvedBy ?? "a former team member"}, {when(v.approvedAt)}
                    </p>
                  )}
                </div>
                {!current && (
                  <button type="button" className="btn-outline btn-sm opacity-70 group-hover:opacity-100" onClick={() => restore(v.id)}>
                    <RotateCcw className="h-3 w-3" /> Restore
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
