"use client";

import { REWRITE_INSTRUCTION_MAX, rewriteFields, type Section } from "@siteryze/shared";
import { ArrowRight, Check, Info, Loader2, Sparkles, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import type { AiRewriteResult, RewriteChange } from "@/lib/types";

const SUGGESTIONS = ["Make it shorter", "Make it friendlier", "Use simpler words", "Sound more professional"];

/**
 * Edit by chat for the selected section: the owner says what to change, the AI
 * suggests new wording, and the owner sees it before and after. Nothing changes
 * until they press Use these changes (one undoable step), and nothing is saved
 * until they save as usual.
 */
export function AiEditBox({
  siteId,
  section,
  pageTitle,
  onApply,
}: {
  siteId: string;
  section: Section;
  pageTitle: string;
  onApply: (changes: RewriteChange[]) => void;
}) {
  const [instruction, setInstruction] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AiRewriteResult | null>(null);

  // Sections that hold only facts (hours, contact details, numbers) have nothing to reword.
  if (rewriteFields(section).length === 0) return null;

  async function ask(text: string) {
    const value = text.trim();
    if (value.length < 2 || busy) return;
    setInstruction(value);
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const res = await api.post<AiRewriteResult>(`/ai/sites/${siteId}/rewrite`, { section, page: pageTitle, instruction: value });
      setResult(res.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(instruction);
  }

  function apply() {
    if (!result) return;
    onApply(result.changes);
    setResult(null);
    setInstruction("");
  }

  return (
    <div className="mb-5 rounded-2xl border border-brand-100 bg-brand-50/50 p-3">
      <p className="flex items-center gap-1.5 text-sm font-bold text-ink">
        <Sparkles className="h-4 w-4 text-brand-600" /> Ask AI to change this section
      </p>

      <form onSubmit={onSubmit} className="mt-2 flex gap-2">
        <input
          className="input py-2"
          value={instruction}
          maxLength={REWRITE_INSTRUCTION_MAX}
          placeholder="e.g. make the headline shorter"
          aria-label="What should the AI change?"
          disabled={busy}
          onChange={(e) => setInstruction(e.target.value)}
        />
        <button type="submit" className="btn btn-sm shrink-0 px-3" disabled={busy || instruction.trim().length < 2} aria-label="Ask AI">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
        </button>
      </form>

      {!result && !busy && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700"
              onClick={() => void ask(s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}

      {result && (
        <div className="mt-3 space-y-2">
          {result.changes.length === 0 ? (
            <p className="flex gap-1.5 rounded-xl bg-white p-2.5 text-xs text-slate-600">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {result.note || "The AI didn't suggest any changes. Try asking another way."}
            </p>
          ) : (
            <>
              {result.changes.map((c) => (
                <div key={c.key} className="rounded-xl bg-white p-2.5 text-xs">
                  <p className="font-semibold text-slate-500">{c.label}</p>
                  {c.before && <p className="mt-1 text-slate-400 line-through decoration-slate-300">{c.before}</p>}
                  <p className="mt-1 text-ink">{c.after}</p>
                </div>
              ))}
              {result.note && <p className="text-xs text-slate-500">{result.note}</p>}
            </>
          )}

          {result.skipped.map((s) => (
            <p key={s.label} className="text-xs text-amber-700">
              Left {s.label.toLowerCase()} as it was: the AI {s.reason}.
            </p>
          ))}

          {result.practice && result.changes.length > 0 && (
            <p className="text-[11px] text-slate-400">Practice mode: these changes come from simple rules, not the AI provider.</p>
          )}

          <div className="flex gap-2">
            {result.changes.length > 0 && (
              <button type="button" className="btn btn-sm" onClick={apply}>
                <Check className="h-4 w-4" /> Use these changes
              </button>
            )}
            <button type="button" className="btn-outline btn-sm" onClick={() => setResult(null)}>
              <X className="h-4 w-4" /> {result.changes.length > 0 ? "Discard" : "Close"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
