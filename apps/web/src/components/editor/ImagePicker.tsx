"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { api, errorMessage, mediaUrl } from "@/lib/api";

interface MediaItem {
  id: string;
  originalName: string;
}

/** Pick an image from the business's media library, or upload a new one. */
export function ImagePicker({ value, onChange, label = "Image" }: { value: string | null | undefined; onChange: (id: string | null) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-1">
      <span className="text-xs font-medium text-gray-700">{label}</span>
      <div className="flex items-center gap-2">
        <div className="flex h-14 w-20 items-center justify-center overflow-hidden rounded border bg-gray-100">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(value)} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="text-[10px] text-gray-400">None</span>
          )}
        </div>
        <button type="button" className="btn-outline py-1" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : value ? "Change" : "Choose"}
        </button>
        {value && (
          <button type="button" className="text-xs text-gray-500 underline" onClick={() => onChange(null)}>
            Remove
          </button>
        )}
      </div>
      {open && (
        <MediaLibrary
          onPick={(id) => {
            onChange(id);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function MediaLibrary({ onPick }: { onPick: (id: string) => void }) {
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const media = useQuery({ queryKey: ["media"], queryFn: async () => (await api.get<MediaItem[]>("/media")).data });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return (await api.post<MediaItem>("/media", form)).data;
    },
    onSuccess: (item) => {
      qc.invalidateQueries({ queryKey: ["media"] });
      onPick(item.id);
    },
  });

  return (
    <div className="space-y-2 rounded border bg-white p-2">
      <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto">
        {media.data?.map((m) => (
          <button key={m.id} type="button" onClick={() => onPick(m.id)} className="aspect-square overflow-hidden rounded border hover:ring-2 hover:ring-blue-500" title={m.originalName}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(m.id)} alt={m.originalName} className="h-full w-full object-cover" />
          </button>
        ))}
        {media.data?.length === 0 && <p className="col-span-3 text-xs text-gray-500">No images yet. Upload one.</p>}
      </div>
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
      <button type="button" className="btn w-full py-1" disabled={upload.isPending} onClick={() => fileInput.current?.click()}>
        {upload.isPending ? "Uploading…" : "Upload new image"}
      </button>
      {upload.error && <p className="text-xs text-red-600">{errorMessage(upload.error)}</p>}
    </div>
  );
}
