"use client";

import { Check, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Status = { state: "idle" | "checking" | "ok" | "bad"; message?: string };

/**
 * Web address field ("name" + ".siteryze.com") that checks availability as you type.
 * `siteId` makes the site's own current address count as available (for renaming).
 */
export function AddressInput({
  value,
  onChange,
  siteId,
  onStatus,
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  siteId?: string;
  onStatus?: (available: boolean) => void;
  id?: string;
}) {
  const [status, setStatus] = useState<Status>({ state: "idle" });

  useEffect(() => {
    if (!value) {
      setStatus({ state: "idle" });
      onStatus?.(false);
      return;
    }
    setStatus({ state: "checking" });
    let cancelled = false;
    // Wait for a pause in typing before asking the server.
    const timer = setTimeout(async () => {
      try {
        const res = await api.get<{ available: boolean; message: string }>("/sites/address-check", { params: { subdomain: value, ...(siteId ? { siteId } : {}) } });
        if (cancelled) return;
        setStatus({ state: res.data.available ? "ok" : "bad", message: res.data.message });
        onStatus?.(res.data.available);
      } catch {
        if (!cancelled) setStatus({ state: "idle" });
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, siteId]);

  const border = status.state === "bad" ? "border-rose-300" : status.state === "ok" ? "border-emerald-300" : "border-slate-200";
  return (
    <div className="space-y-1">
      <div className={`flex items-stretch overflow-hidden rounded-xl border bg-white shadow-sm focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100 ${border}`}>
        <input
          id={id}
          className="min-w-0 flex-1 px-3.5 py-2.5 text-sm outline-none"
          value={value}
          maxLength={32}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s+/g, "-"))}
        />
        <span className="flex items-center border-l border-slate-200 bg-slate-50 px-3 text-sm text-slate-500">.siteryze.com</span>
      </div>
      <p className={`flex items-center gap-1 text-xs ${status.state === "bad" ? "text-rose-600" : status.state === "ok" ? "text-emerald-600" : "text-slate-400"}`} aria-live="polite">
        {status.state === "checking" && (
          <>
            <Loader2 className="h-3 w-3 animate-spin" /> Checking…
          </>
        )}
        {status.state === "ok" && (
          <>
            <Check className="h-3 w-3" /> {status.message}
          </>
        )}
        {status.state === "bad" && (
          <>
            <X className="h-3 w-3" /> {status.message}
          </>
        )}
        {status.state === "idle" && "Letters, numbers and hyphens, 3–32 characters."}
      </p>
    </div>
  );
}
