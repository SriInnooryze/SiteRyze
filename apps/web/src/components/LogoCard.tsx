"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { api, errorMessage, mediaUrl } from "@/lib/api";
import type { BusinessInfo } from "@/lib/types";

/** Business logo: upload one, or import it from LeadRyze CRM branding. Shown in every site header. */
export function LogoCard() {
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const business = useQuery({ queryKey: ["business"], queryFn: async () => (await api.get<BusinessInfo>("/business")).data });

  const done = (data: BusinessInfo) => {
    setError("");
    qc.setQueryData(["business"], data);
    qc.invalidateQueries({ queryKey: ["site"] });
  };
  const fail = (err: unknown) => setError(errorMessage(err));

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      const media = await api.post<{ id: string }>("/media", form);
      return (await api.put<BusinessInfo>("/business/logo", { mediaId: media.data.id })).data;
    },
    onSuccess: done,
    onError: fail,
  });
  const remove = useMutation({ mutationFn: async () => (await api.delete<BusinessInfo>("/business/logo")).data, onSuccess: done, onError: fail });
  const importCrm = useMutation({ mutationFn: async () => (await api.post<BusinessInfo>("/business/logo/import-crm")).data, onSuccess: done, onError: fail });

  const b = business.data;
  const busy = upload.isPending || remove.isPending || importCrm.isPending;

  return (
    <section className="rounded-lg border bg-white p-6">
      <h2 className="mb-1 text-lg font-semibold">Logo</h2>
      <p className="mb-4 text-sm text-gray-600">Shown in the header of every page. JPG, PNG or WebP, up to 5 MB.</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-40 items-center justify-center rounded border border-dashed bg-gray-50">
          {b?.logoMediaId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(b.logoMediaId)} alt="Current logo" className="max-h-16 max-w-36 object-contain" />
          ) : (
            <span className="text-xs text-gray-400">No logo yet</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload.mutate(file);
              e.target.value = "";
            }}
          />
          <button className="btn" disabled={busy} onClick={() => fileInput.current?.click()}>
            {upload.isPending ? "Uploading…" : b?.logoMediaId ? "Replace logo" : "Upload logo"}
          </button>
          <button
            className="btn-outline"
            disabled={busy || !b?.crmLinked}
            title={b?.crmLinked ? "" : "Link this business to LeadRyze first"}
            onClick={() => importCrm.mutate()}
          >
            {importCrm.isPending ? "Importing…" : "Import from LeadRyze CRM"}
          </button>
          {b?.logoMediaId && (
            <button className="btn-outline" disabled={busy} onClick={() => remove.mutate()}>
              Remove
            </button>
          )}
        </div>
      </div>
      {b && !b.crmLinked && <p className="mt-3 text-xs text-gray-500">LeadRyze import becomes available once this business is linked to a LeadRyze account.</p>}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </section>
  );
}
