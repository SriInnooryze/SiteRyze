"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Inbox, Mail, MailOpen, Phone, Trash2, User } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/RequireAuth";
import { confirmDialog, toast } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";

interface Enquiry {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  message: string | null;
  /** Answers to the owner's custom form fields, with the label used at the time. */
  answers: { label: string; value: string }[] | null;
  readAt: string | null;
  createdAt: string;
  site: { id: string; name: string; subdomain: string };
}

export default function EnquiriesPage() {
  return (
    <AppShell>
      <Enquiries />
    </AppShell>
  );
}

const ago = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

/** Inbox for messages sent through the enquiry forms on the business's live sites. */
function Enquiries() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ["enquiries", filter],
    queryFn: async () => (await api.get<{ items: Enquiry[]; unreadCount: number }>("/enquiries", { params: filter === "unread" ? { unread: "true" } : {} })).data,
    refetchInterval: 30_000,
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["enquiries"] });
  const markRead = useMutation({
    mutationFn: ({ id, read }: { id: string; read: boolean }) => api.patch(`/enquiries/${id}`, { read }),
    onSuccess: refresh,
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/enquiries/${id}`),
    onSuccess: () => {
      setOpenId(null);
      refresh();
      toast.success("Enquiry deleted");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const items = list.data?.items ?? [];
  const open = items.find((e) => e.id === openId) ?? items[0] ?? null;

  // Opening an unread enquiry marks it read.
  useEffect(() => {
    if (open && !open.readAt && !markRead.isPending) markRead.mutate({ id: open.id, read: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open?.id]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Engage</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.02em]">Enquiries</h1>
          <p className="mt-1 text-slate-500">Messages from the contact forms on your live websites.</p>
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {(["all", "unread"] as const).map((f) => (
            <button
              key={f}
              onClick={() => {
                setFilter(f);
                setOpenId(null);
              }}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold capitalize transition ${filter === f ? "bg-white shadow-sm" : "text-slate-500 hover:text-ink"}`}
            >
              {f}
              {f === "unread" && list.data?.unreadCount ? ` (${list.data.unreadCount})` : ""}
            </button>
          ))}
        </div>
      </div>

      {list.isLoading && <div className="card h-80 animate-pulse bg-slate-100" />}

      {list.data && items.length === 0 && (
        <div className="card flex flex-col items-center px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Inbox className="h-6 w-6" />
          </span>
          <h2 className="mt-4 text-lg font-extrabold">{filter === "unread" ? "You're all caught up" : "No enquiries yet"}</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-600">
            {filter === "unread" ? "Every enquiry has been read." : "When visitors fill in the form on your published website, their messages land here."}
          </p>
        </div>
      )}

      {items.length > 0 && open && (
        <div className="card grid min-h-[480px] overflow-hidden md:grid-cols-[340px_1fr]">
          <ul className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto border-b border-slate-100 md:border-b-0 md:border-r">
            {items.map((e) => (
              <li key={e.id}>
                <button onClick={() => setOpenId(e.id)} className={`flex w-full gap-3 p-4 text-left transition ${e.id === open.id ? "bg-brand-50" : "hover:bg-slate-50"}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${e.readAt ? "bg-transparent" : "bg-brand-500"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate ${e.readAt ? "font-medium" : "font-bold"}`}>{e.name || e.email || e.phone}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{ago(e.createdAt)}</span>
                    </span>
                    <span className="block truncate text-xs text-slate-500">{e.site.name}</span>
                    <span className="mt-1 block truncate text-sm text-slate-600">{e.message || "No message"}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <article className="flex flex-col p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-extrabold">{open.name || "Unnamed visitor"}</h2>
                <p className="text-sm text-slate-500">
                  via <span className="font-semibold">{open.site.name}</span> · {new Date(open.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex gap-2">
                <button className="btn-outline btn-sm" onClick={() => markRead.mutate({ id: open.id, read: !open.readAt })}>
                  {open.readAt ? <Mail className="h-3.5 w-3.5" /> : <MailOpen className="h-3.5 w-3.5" />}
                  Mark {open.readAt ? "unread" : "read"}
                </button>
                <button
                  className="btn-ghost btn-sm hover:text-rose-600"
                  onClick={async () => {
                    if (await confirmDialog({ title: "Delete this enquiry?", message: "This cannot be undone.", confirmLabel: "Delete", danger: true })) remove.mutate(open.id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>

            <dl className="mt-6 grid gap-3 sm:grid-cols-2">
              {open.email && <Detail icon={Mail} label="Email" value={open.email} href={`mailto:${open.email}`} />}
              {open.phone && <Detail icon={Phone} label="Phone" value={open.phone} href={`tel:${open.phone.replace(/[^\d+]/g, "")}`} />}
              {open.company && <Detail icon={Building2} label="Company" value={open.company} />}
              {open.name && <Detail icon={User} label="Name" value={open.name} />}
            </dl>

            {open.answers && open.answers.length > 0 && (
              <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200">
                <p className="label border-b border-slate-100 bg-slate-50 px-4 py-2">Other answers</p>
                <dl className="divide-y divide-slate-100">
                  {open.answers.map((a, i) => (
                    <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 px-4 py-2.5 text-sm">
                      <dt className="text-slate-500">{a.label}</dt>
                      <dd className="whitespace-pre-line font-semibold">{a.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="mt-6 flex-1 rounded-2xl bg-slate-50 p-5">
              <p className="label mb-2">Message</p>
              <p className="whitespace-pre-line text-slate-800">{open.message || "The visitor did not write a message."}</p>
            </div>

            {open.email && (
              <a className="btn mt-6 self-start" href={`mailto:${open.email}?subject=${encodeURIComponent(`Re: your enquiry to ${open.site.name}`)}`}>
                <Mail className="h-4 w-4" /> Reply by email
              </a>
            )}
          </article>
        </div>
      )}
    </div>
  );
}

function Detail({ icon: Icon, label, value, href }: { icon: typeof Mail; label: string; value: string; href?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</dt>
        <dd className="truncate text-sm font-semibold">{href ? <a href={href} className="hover:text-brand-700 hover:underline">{value}</a> : value}</dd>
      </div>
    </div>
  );
}
