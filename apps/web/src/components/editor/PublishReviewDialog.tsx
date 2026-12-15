"use client";

import { reviewSite, type SiteContent } from "@siteryze/shared";
import { AlertTriangle, CheckCircle2, EyeOff, FileText, Info, Loader2, Rocket, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { siteUrl } from "@/lib/media";
import { SECTION_META } from "@/lib/sectionMeta";

/**
 * The approval step the brief asks for: the owner sees what will go live, what stays
 * hidden and which sections state facts, and confirms they have read it. The API only
 * publishes the exact draft shown here.
 */
export function PublishReviewDialog({
  siteName,
  subdomain,
  content,
  logoMediaId,
  busy,
  onPublish,
  onGoTo,
  onClose,
}: {
  siteName: string;
  subdomain: string;
  content: SiteContent;
  logoMediaId: string | null;
  busy: boolean;
  onPublish: () => void;
  /** Close the review and open this page (and section) in the editor. */
  onGoTo: (slug: string, sectionId?: string) => void;
  onClose: () => void;
}) {
  const review = useMemo(() => reviewSite(content, { siteName, logoMediaId }), [content, siteName, logoMediaId]);
  const [readAll, setReadAll] = useState(false);
  const [factsTrue, setFactsTrue] = useState(false);
  const needsFacts = review.facts.length > 0;
  const ready = readAll && (!needsFacts || factsTrue) && !busy;
  const titleOf = (slug: string) => content.pages.find((p) => p.slug === slug)?.title ?? slug;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-ink/40 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={() => !busy && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="publish-review-title"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) onPublish();
        }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between border-b border-slate-100 p-6">
          <div>
            <span className="badge-brand">
              <ShieldCheck className="h-3 w-3" /> Review and publish
            </span>
            <h2 id="publish-review-title" className="mt-2 text-2xl font-extrabold">
              Check your site before it goes live
            </h2>
            <p className="text-sm text-slate-600">
              Visitors will see this at <span className="font-semibold text-slate-800">{siteUrl(subdomain).replace(/^https?:\/\//, "")}</span>.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="btn-ghost" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto p-6">
          <section>
            <h3 className="label mb-2">What goes live</h3>
            <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
              {review.pages.map((p) => (
                <li key={p.slug} className="flex items-start gap-3 p-3">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {p.title} <span className="font-normal text-slate-400">{p.slug}</span>
                    </p>
                    <p className="text-xs text-slate-600">
                      {p.visible} section{p.visible === 1 ? "" : "s"} visible
                      {p.hidden.length > 0 && (
                        <span className="text-slate-500">
                          {" · "}
                          <EyeOff className="inline h-3 w-3" /> {p.hidden.length} hidden until you add your info ({p.hidden.map((h) => SECTION_META[h.type].name).join(", ")})
                        </span>
                      )}
                    </p>
                  </div>
                  <button type="button" className="btn-outline btn-sm shrink-0" disabled={busy} onClick={() => onGoTo(p.slug)}>
                    Read it
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {review.notes.length > 0 && (
            <section>
              <h3 className="label mb-2">Worth a look</h3>
              <ul className="space-y-2">
                {review.notes.map((n, i) => (
                  <li
                    key={i}
                    className={`flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-sm ${n.level === "warn" ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700"}`}
                  >
                    {n.level === "warn" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> : <Info className="mt-0.5 h-4 w-4 shrink-0" />}
                    <span className="flex-1">{n.text}</span>
                    <button type="button" className="shrink-0 text-xs font-semibold underline underline-offset-2" disabled={busy} onClick={() => onGoTo(n.slug, n.sectionId)}>
                      Go to {titleOf(n.slug)}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-slate-500">None of these stop you publishing.</p>
            </section>
          )}

          <section className="space-y-3 rounded-2xl bg-emerald-50/70 p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4" /> Your approval
            </h3>
            <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-800">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-600" checked={readAll} onChange={(e) => setReadAll(e.target.checked)} disabled={busy} />
              <span>I've read the text on every page, including anything the AI wrote, and it's ready for visitors.</span>
            </label>
            {needsFacts && (
              <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-800">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-600" checked={factsTrue} onChange={(e) => setFactsTrue(e.target.checked)} disabled={busy} />
                <span>
                  Everything in these sections is true, and we have permission to show the names, quotes and photos in them:
                  <span className="mt-1 block text-xs font-medium text-slate-600">{review.facts.map((f) => `${SECTION_META[f.type].name} on ${f.pageTitle}`).join(" · ")}</span>
                </span>
              </label>
            )}
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          <p className="text-xs text-slate-500">You can update or take the site offline any time.</p>
          <div className="flex gap-2">
            <button type="button" className="btn-outline" onClick={onClose} disabled={busy}>
              Keep editing
            </button>
            <button type="submit" className="btn" disabled={!ready} title={ready ? undefined : "Tick the boxes above first"}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
              Approve &amp; publish
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
