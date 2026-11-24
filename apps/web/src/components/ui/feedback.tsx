"use client";

import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { create } from "zustand";

/* ---------- Toasts ---------- */

type ToastKind = "success" | "error" | "info";
interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

const useToasts = create<{ toasts: Toast[]; push: (kind: ToastKind, message: string) => void; dismiss: (id: number) => void }>((set) => ({
  toasts: [],
  push: (kind, message) => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, kind, message }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), kind === "error" ? 6000 : 3000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** toast.success("Saved") from anywhere, no hook needed. */
export const toast = {
  success: (m: string) => useToasts.getState().push("success", m),
  error: (m: string) => useToasts.getState().push("error", m),
  info: (m: string) => useToasts.getState().push("info", m),
};

const toastIcon = {
  success: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
  error: <XCircle className="h-5 w-5 text-rose-500" />,
  info: <Info className="h-5 w-5 text-brand-500" />,
};

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} role="status" className="pointer-events-auto flex animate-toast-in items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-card">
          {toastIcon[t.kind]}
          <p className="flex-1 text-sm font-medium text-ink">{t.message}</p>
          <button aria-label="Dismiss" onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

/* ---------- Confirm dialog ---------- */

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
}
interface ConfirmState extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

const useConfirmStore = create<{ current: ConfirmState | null; set: (c: ConfirmState | null) => void }>((set) => ({
  current: null,
  set: (current) => set({ current }),
}));

/** `if (await confirmDialog({ title: "Remove?" })) …` — a styled replacement for window.confirm. */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => useConfirmStore.getState().set({ ...options, resolve }));
}

export function ConfirmHost() {
  const { current, set } = useConfirmStore();
  const confirmBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!current) return;
    confirmBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!current) return null;
  function close(ok: boolean) {
    current?.resolve(ok);
    set(null);
  }

  return (
    <div className="fixed inset-0 z-[90] flex animate-fade-in items-center justify-center bg-ink/40 p-4 backdrop-blur-sm" onClick={() => close(false)}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-sm animate-pop-in rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-full ${current.danger ? "bg-rose-100 text-rose-600" : "bg-brand-100 text-brand-600"}`}>
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 id="confirm-title" className="text-lg font-bold">
          {current.title}
        </h2>
        {current.message && <p className="mt-1 text-sm text-slate-600">{current.message}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-outline" onClick={() => close(false)}>
            Cancel
          </button>
          <button ref={confirmBtn} className={current.danger ? "btn-danger" : "btn"} onClick={() => close(true)}>
            {current.confirmLabel ?? "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
