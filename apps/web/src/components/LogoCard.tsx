"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CloudDownload, ImageIcon, Loader2, PenLine, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { LogoEditDialog } from "@/components/LogoEditDialog";
import { SiteLogo } from "@/components/site/SiteLogo";
import { confirmDialog, toast } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import type { BusinessInfo } from "@/lib/types";

/** Business logo: upload one, or import it from LeadRyze CRM branding. Shown in every site header. */
export function LogoCard() {
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const business = useQuery({ queryKey: ["business"], queryFn: async () => (await api.get<BusinessInfo>("/business")).data });

  const done = (message: string) => (data: BusinessInfo) => {
    qc.setQueryData(["business"], data);
    qc.invalidateQueries({ queryKey: ["site"] });
    toast.success(message);
  };
  const fail = (err: unknown) => toast.error(errorMessage(err));

  const upload = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      const media = await api.post<{ id: string }>("/media", form);
      return (await api.put<BusinessInfo>("/business/logo", { mediaId: media.data.id })).data;
    },
    onSuccess: done("Logo updated on all your sites"),
    onError: fail,
  });
  const remove = useMutation({ mutationFn: async () => (await api.delete<BusinessInfo>("/business/logo")).data, onSuccess: done("Logo removed"), onError: fail });
  const importCrm = useMutation({ mutationFn: async () => (await api.post<BusinessInfo>("/business/logo/import-crm")).data, onSuccess: done("Logo imported from LeadRyze"), onError: fail });

  const b = business.data;
  const busy = upload.isPending || remove.isPending || importCrm.isPending;

  return (
    <div className="card flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
      <div className="flex h-28 w-full shrink-0 items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-[repeating-conic-gradient(#f8fafc_0_25%,#fff_0_50%)] bg-[length:16px_16px] sm:w-48">
        {upload.isPending ? (
          <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
        ) : b?.logoMediaId ? (
          <SiteLogo mediaId={b.logoMediaId} style={b.logoStyle} alt="Current logo" />
        ) : (
          <span className="flex flex-col items-center gap-1 text-xs text-slate-400">
            <ImageIcon className="h-6 w-6" /> No logo yet
          </span>
        )}
      </div>
      <div className="flex-1">
        <h3 className="font-bold">Logo</h3>
        <p className="mt-1 text-sm text-slate-600">Appears in the header of every page on all your sites. JPG, PNG or WebP, up to 5 MB.</p>
        <div className="mt-4 flex flex-wrap gap-2">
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
          {b?.logoMediaId && (
            <button className="btn py-2" disabled={busy} onClick={() => setEditing(true)}>
              <PenLine className="h-4 w-4" /> Edit logo
            </button>
          )}
          <button className={`${b?.logoMediaId ? "btn-outline" : "btn"} py-2`} disabled={busy} onClick={() => fileInput.current?.click()}>
            <Upload className="h-4 w-4" /> {b?.logoMediaId ? "Replace logo" : "Upload logo"}
          </button>
          <button
            className="btn-outline py-2"
            disabled={busy || !b?.crmLinked}
            title={b?.crmLinked ? "Copy the logo from LeadRyze Settings → Branding" : "Link this business to LeadRyze first"}
            onClick={() => importCrm.mutate()}
          >
            {importCrm.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudDownload className="h-4 w-4" />} Import from LeadRyze
          </button>
          {b?.logoMediaId && (
            <button
              className="btn-ghost"
              disabled={busy}
              onClick={async () => {
                if (await confirmDialog({ title: "Remove your logo?", message: "Your sites will show the business name instead.", confirmLabel: "Remove", danger: true })) remove.mutate();
              }}
            >
              <Trash2 className="h-4 w-4" /> Remove
            </button>
          )}
        </div>
        {b && !b.crmLinked && <p className="mt-3 text-xs text-slate-500">LeadRyze import unlocks once this business is linked to a LeadRyze account.</p>}
      </div>
      {editing && b?.logoMediaId && <LogoEditDialog business={b} onClose={() => setEditing(false)} />}
    </div>
  );
}
