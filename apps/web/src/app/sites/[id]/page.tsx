"use client";

import {
  AI_TONES,
  MAX_PAGES,
  RESERVED_SLUGS,
  SECTION_TYPES,
  moveItem,
  newPage,
  pageSeo,
  rewriteFields,
  setRewriteField,
  seoChecklist,
  slugFor,
  uniqueSlug,
  newSection,
  siteContentSchema,
  themeSchema,
  type BusinessFacts,
  type Page,
  type Section,
  type SectionType,
  type SiteContent,
  type Theme,
} from "@siteryze/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowDown, ArrowLeft, ArrowUp, CloudCheck, ExternalLink, Eye, History, Layers, Loader2, Monitor, Palette, Plus, Redo2, Rocket, Save, Settings, Smartphone, Sparkles, Trash2, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AiDraftDialog, useAiStatus } from "@/components/editor/AiDraftDialog";
import { AiEditBox } from "@/components/editor/AiEditBox";
import { PublishReviewDialog } from "@/components/editor/PublishReviewDialog";
import { PageSettings, SectionForm } from "@/components/editor/SectionForm";
import { ThemePanel } from "@/components/editor/ThemePanel";
import { VersionsPanel } from "@/components/editor/VersionsPanel";
import { IconButton } from "@/components/editor/fields";
import { ScaledFrame } from "@/components/editor/ScaledFrame";
import { focusedFieldKey, useEditHistory } from "@/components/editor/useEditHistory";
import { FullPageSpinner, RequireAuth } from "@/components/RequireAuth";
import { SiteRenderer } from "@/components/site/SiteRenderer";
import { confirmDialog, toast } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import { siteUrl } from "@/lib/media";
import { SECTION_META } from "@/lib/sectionMeta";
import type { AiDraftResult, RewriteChange, SiteDetail } from "@/lib/types";

export default function EditorPage() {
  return (
    <RequireAuth>
      <Editor />
    </RequireAuth>
  );
}

type Tab = "sections" | "style" | "history";

/**
 * Stage 3 editor. The whole site is edited in memory as JSON; "Save" sends it to
 * the API, which validates it and stores a new version. Nothing is public until "Publish".
 */
function Editor() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const detail = useQuery({ queryKey: ["site", id], queryFn: async () => (await api.get<SiteDetail>(`/sites/${id}`)).data });

  const [content, setContent] = useState<SiteContent | null>(null);
  const [theme, setTheme] = useState<Theme | null>(null);
  const [slug, setSlug] = useState("/");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"" | "saving" | "publishing">("");
  const [problems, setProblems] = useState<string[]>([]);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [tab, setTab] = useState<Tab>("sections");
  const [adding, setAdding] = useState(false);
  const [addingPage, setAddingPage] = useState(false);
  const [newPageTitle, setNewPageTitle] = useState("");
  const aiStatus = useAiStatus();
  const [aiOpen, setAiOpen] = useState(false);
  /** Tone of the style picked when the site was created; the AI draft starts with it. */
  const [aiTone, setAiTone] = useState<BusinessFacts["tone"] | undefined>(undefined);
  const [aiNote, setAiNote] = useState<Pick<AiDraftResult, "skipped" | "practice"> | null>(null);
  /** The saved draft the owner is reviewing; only this exact version can be published. */
  const [review, setReview] = useState<{ versionId: string; savedAt: string } | null>(null);
  /** Site settings sends owners here with ?publish=1 so publishing always goes through review. */
  const [reviewOnLoad, setReviewOnLoad] = useState(false);

  // New sites arrive with ?draft=1 when the owner asked for an AI first draft.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("publish") === "1") {
      setReviewOnLoad(true);
      params.delete("publish");
      const rest = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
    }
    if (params.get("draft") !== "1") return;
    const tone = params.get("tone");
    if (tone && (AI_TONES as readonly string[]).includes(tone)) setAiTone(tone as BusinessFacts["tone"]);
    setAiOpen(true);
    params.delete("draft");
    params.delete("tone");
    const rest = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
  }, []);

  // Load the saved draft into the editor once.
  useEffect(() => {
    if (detail.data?.draft && content === null) {
      setContent(detail.data.draft.content);
      setTheme(detail.data.site.theme as unknown as Theme);
    }
  }, [detail.data, content]);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const allSectionIds = useMemo(() => content?.pages.flatMap((p) => p.sections.map((s) => s.id)) ?? [], [content]);

  /** Validates in the browser first, with the same Zod schema the API uses. */
  const save = useCallback(async (): Promise<boolean> => {
    if (!content || !theme) return false;
    const toSave = cleaned(content);
    const checked = siteContentSchema.safeParse(toSave);
    const themeChecked = themeSchema.safeParse(theme);
    if (!checked.success || !themeChecked.success) {
      const issues = [...(checked.error?.issues ?? []), ...(themeChecked.error?.issues ?? [])];
      setProblems(issues.slice(0, 5).map((i) => describeIssue(toSave, i.path, i.message)));
      toast.error("Some fields need fixing before you can save");
      return false;
    }
    setBusy("saving");
    try {
      await api.put(`/sites/${id}/draft`, { content: toSave, theme });
      setContent(toSave);
      setDirty(false);
      setProblems([]);
      await Promise.all([qc.invalidateQueries({ queryKey: ["site", id] }), qc.invalidateQueries({ queryKey: ["versions", id] })]);
      toast.success("Draft saved");
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setBusy("");
    }
  }, [content, theme, id, qc]);

  /* ---------- Undo / redo ---------- */
  const history = useEditHistory();
  const undoRef = useRef<() => void>(() => {});
  const redoRef = useRef<() => void>(() => {});

  /* ---------- Autosave ---------- */
  // A few seconds after the last edit, save quietly. The API folds these into the
  // current draft version, so history only gains a version per editing session.
  const [autosave, setAutosave] = useState<{ state: "idle" | "saving" | "saved" | "invalid" | "error"; at?: Date }>({ state: "idle" });
  const latest = useRef({ content, theme });
  latest.current = { content, theme };

  useEffect(() => {
    if (!dirty || busy || !content || !theme) return;
    const timer = setTimeout(async () => {
      const snapshot = { content, theme };
      const toSave = cleaned(content);
      if (!siteContentSchema.safeParse(toSave).success || !themeSchema.safeParse(theme).success) {
        setAutosave({ state: "invalid" });
        return;
      }
      setAutosave({ state: "saving" });
      try {
        await api.put(`/sites/${id}/draft`, { content: toSave, theme, autosave: true });
        // Only mark clean if nothing changed while the request was in flight.
        if (latest.current.content === snapshot.content && latest.current.theme === snapshot.theme) setDirty(false);
        setAutosave({ state: "saved", at: new Date() });
        void qc.invalidateQueries({ queryKey: ["site", id] });
        void qc.invalidateQueries({ queryKey: ["versions", id] });
      } catch {
        setAutosave({ state: "error" });
      }
    }, 3000);
    return () => clearTimeout(timer);
  }, [content, theme, dirty, busy, id, qc]);

  // Keyboard: Ctrl/Cmd+S save, Ctrl/Cmd+Z undo, Ctrl/Cmd+Shift+Z or Ctrl+Y redo.
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        void saveRef.current();
      } else if ((key === "z" && e.shiftKey) || key === "y") {
        e.preventDefault();
        redoRef.current();
      } else if (key === "z") {
        e.preventDefault();
        undoRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Opened from Site settings' "Publish": start the review once the draft has loaded.
  const openReviewRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    if (reviewOnLoad && content) {
      setReviewOnLoad(false);
      void openReviewRef.current();
    }
  }, [reviewOnLoad, content]);

  if (detail.isLoading || (detail.data?.draft && !content)) return <FullPageSpinner label="Opening the editor…" />;
  if (detail.error) return <p className="p-8 text-sm text-rose-600">{errorMessage(detail.error)}</p>;
  if (!detail.data || !content || !theme) return <p className="p-8 text-sm text-slate-500">This site has no draft yet.</p>;

  const { site, logoMediaId, logoStyle } = detail.data;
  const page = content.pages.find((p) => p.slug === slug) ?? content.pages[0];
  const pageIndex = content.pages.indexOf(page);
  const selected = page.sections.find((s) => s.id === selectedId) ?? null;
  const isLive = Boolean(site.publishedVersionId) && site.publishedVersionId === site.draftVersionId && !dirty;

  /**
   * Every edit goes through here so it can be undone.
   * "typing" edits in quick succession merge into one undo step; actions never merge.
   */
  function change(next: SiteContent, kind: "typing" | "action" = "action") {
    history.record({ content: content!, theme: theme! }, kind === "typing" ? `typing:${focusedFieldKey()}` : `action:${Date.now()}:${Math.random()}`);
    setContent(next);
    setDirty(true);
  }
  function changeTheme(next: Theme) {
    history.record({ content: content!, theme: theme! }, "theme");
    setTheme(next);
    setDirty(true);
  }
  function applySnapshot(s: { content: SiteContent; theme: Theme }) {
    setContent(s.content);
    setTheme(s.theme);
    setDirty(true);
    if (!s.content.pages.some((p) => p.slug === slug)) setSlug("/");
  }
  function undo() {
    const prev = history.undo({ content: content!, theme: theme! });
    if (prev) applySnapshot(prev);
  }
  function redo() {
    const next = history.redo({ content: content!, theme: theme! });
    if (next) applySnapshot(next);
  }
  undoRef.current = undo;
  redoRef.current = redo;

  const updatePage = (next: Page, kind: "typing" | "action" = "action") => change({ ...content!, pages: content!.pages.map((p, i) => (i === pageIndex ? next : p)) }, kind);
  const updateSections = (sections: Section[], kind: "typing" | "action" = "action") => updatePage({ ...page, sections }, kind);

  /**
   * Applies the AI's suggested wording to the selected section as one undoable step.
   * A field the owner changed while the AI was working keeps the owner's text.
   */
  function applyRewrite(sectionId: string, changes: RewriteChange[]) {
    const current = page.sections.find((s) => s.id === sectionId);
    if (!current) return;
    const fields = new Map(rewriteFields(current).map((f) => [f.key, f.current]));
    let next = current;
    let kept = 0;
    for (const c of changes) {
      if (fields.get(c.key) !== c.before) continue;
      next = setRewriteField(next, c.key, c.after);
      kept++;
    }
    if (kept === 0) {
      toast.error("You changed this text while the AI was working, so nothing was replaced.");
      return;
    }
    updateSections(page.sections.map((s) => (s.id === sectionId ? next : s)));
    toast.success(kept === 1 ? "Change applied. Undo if you don't like it." : `${kept} changes applied. Undo if you don't like them.`);
  }

  function addSection(type: SectionType) {
    const section = newSection(type, allSectionIds);
    updateSections([...page.sections, section]);
    setSelectedId(section.id);
    setAdding(false);
  }

  async function removeSection(sectionId: string) {
    const ok = await confirmDialog({
      title: "Remove this section?",
      message: "You can bring it back from History until you save over it.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    updateSections(page.sections.filter((s) => s.id !== sectionId));
    if (selectedId === sectionId) setSelectedId(null);
  }

  /** Save any changes, then show the review of that saved draft. */
  async function openReview() {
    if (dirty && !(await save())) return;
    const fresh = (await detail.refetch()).data;
    if (!fresh?.draft) {
      toast.error("Couldn't load your draft. Try again.");
      return;
    }
    setContent(fresh.draft.content);
    setReview({ versionId: fresh.draft.id, savedAt: fresh.draft.savedAt });
  }
  openReviewRef.current = openReview;

  /** Publishes exactly the reviewed draft; the API refuses if it changed since. */
  async function publish() {
    if (!review) return;
    setBusy("publishing");
    try {
      await api.post(`/sites/${id}/publish`, { ...review, approved: true });
      setReview(null);
      toast.success("Approved and published! Your changes are live.");
    } catch (err) {
      setReview(null);
      toast.error(errorMessage(err));
    } finally {
      setBusy("");
      await Promise.all([qc.invalidateQueries({ queryKey: ["site", id] }), qc.invalidateQueries({ queryKey: ["versions", id] }), qc.invalidateQueries({ queryKey: ["sites"] })]);
    }
  }

  function goTo(pageSlug: string, sectionId?: string) {
    setReview(null);
    setSlug(pageSlug);
    setSelectedId(sectionId ?? null);
    setTab("sections");
  }

  function restore(restored: SiteContent) {
    // Undoable, so no "discard changes?" question needed.
    change(restored);
    setSelectedId(null);
    if (!restored.pages.some((p) => p.slug === slug)) setSlug("/");
    toast.info("Version loaded. Press Ctrl+Z to undo.");
  }

  /** One undoable change; autosave stores it as a draft. Nothing goes live until Publish. */
  function applyAiDraft(r: AiDraftResult) {
    change(r.content);
    setSelectedId(null);
    setAiOpen(false);
    setAiNote(r.skipped.length > 0 || r.practice ? { skipped: r.skipped, practice: r.practice } : null);
    void qc.invalidateQueries({ queryKey: ["business"] });
    void qc.invalidateQueries({ queryKey: ["ai-status"] });
    toast.success(`Draft written: ${r.filled} piece${r.filled === 1 ? "" : "s"} of text. Check each page, then publish. Ctrl+Z undoes it.`);
  }

  function goToPage(s: string) {
    setSlug(s);
    setSelectedId(null);
  }

  /* ---------- Pages ---------- */

  function closeAddPage() {
    setAddingPage(false);
    setNewPageTitle("");
  }

  function addPage() {
    const title = newPageTitle.trim();
    if (!title || content!.pages.length >= MAX_PAGES) return;
    const created = newPage(title, content!.pages, RESERVED_SLUGS);
    change({ ...content!, pages: [...content!.pages, created] });
    goToPage(created.slug);
    setSelectedId(created.sections[0]?.id ?? null);
    closeAddPage();
    toast.success(`Page “${title}” added. Edit its banner, then add more sections.`);
  }

  /** Page settings changes; keeps the editor on the page if its address changes. */
  function updateCurrentPage(next: Page) {
    updatePage(next, "typing");
    if (next.slug !== page.slug) setSlug(next.slug);
  }

  function movePage(direction: -1 | 1) {
    change({ ...content!, pages: moveItem(content!.pages, pageIndex, direction) });
  }

  async function deletePage() {
    const ok = await confirmDialog({
      title: `Delete the “${page.title}” page?`,
      message: "Its sections go too. You can bring it back from History until you save over it.",
      confirmLabel: "Delete page",
      danger: true,
    });
    if (!ok) return;
    change({ ...content!, pages: content!.pages.filter((_, i) => i !== pageIndex) });
    goToPage("/");
  }

  const status = dirty
    ? autosave.state === "invalid"
      ? { label: "Fix errors to autosave", cls: "badge-warn" }
      : autosave.state === "error"
        ? { label: "Autosave failed: press Save", cls: "badge-warn" }
        : { label: autosave.state === "saving" ? "Saving…" : "Unsaved changes", cls: "badge-warn" }
    : isLive
      ? { label: "Live", cls: "badge-live" }
      : site.publishedVersionId
        ? { label: "Saved, not published", cls: "badge-brand" }
        : { label: "Draft", cls: "badge-draft" };

  return (
    <div className="flex h-screen flex-col bg-slate-100">
      {/* Top bar */}
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-3 sm:px-4">
        <Link href="/dashboard" className="btn-ghost" aria-label="Back to websites">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-extrabold">{site.name}</p>
          <p className="truncate text-xs text-slate-500">{site.subdomain}.siteryze.com</p>
        </div>
        <span className={`${status.cls} hidden sm:inline-flex`}>{status.label}</span>
        {!dirty && autosave.state === "saved" && autosave.at && (
          <span className="hidden items-center gap-1 text-xs text-slate-400 lg:flex" title="Your changes are saved automatically">
            <CloudCheck className="h-3.5 w-3.5" /> Saved {autosave.at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
          </span>
        )}
        <div className="flex items-center">
          <button className="btn-ghost px-2" disabled={!history.canUndo} onClick={undo} title="Undo (Ctrl+Z)" aria-label="Undo">
            <Undo2 className="h-4 w-4" />
          </button>
          <button className="btn-ghost px-2" disabled={!history.canRedo} onClick={redo} title="Redo (Ctrl+Y)" aria-label="Redo">
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-auto hidden rounded-xl bg-slate-100 p-1 md:flex">
          {(
            [
              ["desktop", Monitor, "Desktop"],
              ["mobile", Smartphone, "Mobile"],
            ] as const
          ).map(([d, Icon, label]) => (
            <button
              key={d}
              onClick={() => setDevice(d)}
              aria-pressed={device === d}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${device === d ? "bg-white text-ink shadow-sm" : "text-slate-500 hover:text-ink"}`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          {aiStatus.data?.available && (
            <button className="btn-outline py-2" disabled={busy !== ""} onClick={() => setAiOpen(true)} title="Write the site's text from a few answers about your business">
              <Sparkles className="h-4 w-4" />
              <span className="hidden xl:inline">AI draft</span>
            </button>
          )}
          <Link href={`/sites/${site.id}/settings`} className="btn-ghost" title="Site settings: name, address, unpublish, duplicate, delete" aria-label="Site settings">
            <Settings className="h-4 w-4" />
          </Link>
          <Link href={`/preview/${site.id}`} className="btn-ghost hidden lg:inline-flex" title="Full-screen preview">
            <Eye className="h-4 w-4" />
          </Link>
          {site.publishedVersionId && (
            <a href={siteUrl(site.subdomain)} target="_blank" rel="noreferrer" className="btn-ghost hidden lg:inline-flex" title="View live site">
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <button className="btn-outline py-2" disabled={busy !== ""} onClick={save} title="Save a version you can come back to (Ctrl+S). Changes also save automatically.">
            {busy === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span className="hidden sm:inline">Save</span>
          </button>
          <button className="btn py-2" disabled={isLive || busy !== ""} onClick={() => void openReview()} title="Review what goes live, approve it, then publish">
            {busy === "publishing" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
            Publish
          </button>
        </div>
      </header>

      {problems.length > 0 && (
        <div className="flex items-start gap-3 border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <strong>Fix these to save:</strong>
            <ul className="mt-0.5 list-disc pl-5">
              {problems.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>
          <button aria-label="Dismiss" onClick={() => setProblems([])}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {aiNote && (
        <div className="flex items-start gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            {aiNote.practice && (
              <p>
                <strong>Practice mode:</strong> the AI provider isn't connected yet, so this draft is built from your own answers. Rewrite anything that reads stiffly.
              </p>
            )}
            {aiNote.skipped.length > 0 && (
              <>
                <p>
                  <strong>Left for you to write</strong> ({aiNote.skipped.length}), because the AI text included facts you didn't give us:
                </p>
                <ul className="mt-0.5 list-disc pl-5">
                  {aiNote.skipped.slice(0, 5).map((s) => (
                    <li key={s.key}>
                      {s.page} page: {s.reason}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <button aria-label="Dismiss" onClick={() => setAiNote(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {review && (
        <PublishReviewDialog
          siteName={site.name}
          subdomain={site.subdomain}
          content={content}
          logoMediaId={logoMediaId}
          busy={busy === "publishing"}
          onPublish={() => void publish()}
          onGoTo={goTo}
          onClose={() => setReview(null)}
        />
      )}
      {aiOpen && <AiDraftDialog siteId={site.id} content={cleaned(content)} initialTone={aiTone} onDraft={applyAiDraft} onClose={() => setAiOpen(false)} />}

      <div className="grid min-h-0 flex-1 grid-cols-[288px_1fr_360px]">
        {/* Left sidebar */}
        <aside className="flex min-h-0 flex-col border-r border-slate-200 bg-white">
          <nav className="grid grid-cols-3 gap-1 border-b border-slate-100 p-2" aria-label="Editor panels">
            {(
              [
                ["sections", Layers, "Sections"],
                ["style", Palette, "Style"],
                ["history", History, "History"],
              ] as const
            ).map(([t, Icon, label]) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                aria-pressed={tab === t}
                className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition ${tab === t ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-50 hover:text-ink"}`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {tab === "sections" && (
              <div className="space-y-5">
                <div>
                  <p className="label mb-2">
                    Pages{" "}
                    <span className="font-normal text-slate-400">
                      ({content.pages.length}/{MAX_PAGES})
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {content.pages.map((p) => (
                      <button
                        key={p.slug}
                        onClick={() => goToPage(p.slug)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${p.slug === page.slug ? "bg-ink text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
                      >
                        {p.title}
                      </button>
                    ))}
                    {!addingPage && content.pages.length < MAX_PAGES && (
                      <button
                        onClick={() => setAddingPage(true)}
                        className="flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-3 py-1 text-xs font-semibold text-slate-500 transition hover:border-brand-400 hover:text-brand-700"
                      >
                        <Plus className="h-3 w-3" /> Add page
                      </button>
                    )}
                  </div>
                  {addingPage && (
                    <form
                      className="mt-2 animate-pop-in space-y-2 rounded-2xl border border-brand-200 bg-brand-50/50 p-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        addPage();
                      }}
                    >
                      <label className="block space-y-1">
                        <span className="label">New page name</span>
                        <input
                          autoFocus
                          className="input py-2"
                          maxLength={60}
                          placeholder="e.g. Our Team, Pricing, FAQ"
                          value={newPageTitle}
                          onChange={(e) => setNewPageTitle(e.target.value)}
                          onKeyDown={(e) => e.key === "Escape" && closeAddPage()}
                        />
                      </label>
                      {newPageTitle.trim() && (
                        <p className="text-[11px] text-slate-500">
                          Address: {site.subdomain}.siteryze.com
                          <strong>{uniqueSlug(slugFor(newPageTitle), content.pages.map((p) => p.slug), RESERVED_SLUGS)}</strong>
                        </p>
                      )}
                      <div className="flex gap-2">
                        <button className="btn btn-sm flex-1" disabled={!newPageTitle.trim()}>
                          <Plus className="h-3.5 w-3.5" /> Add page
                        </button>
                        <button type="button" className="btn-outline btn-sm" onClick={closeAddPage}>
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                  {content.pages.length >= MAX_PAGES && <p className="mt-2 text-[11px] text-slate-500">You have reached the {MAX_PAGES}-page limit.</p>}
                </div>

                <div>
                  <p className="label mb-2">Sections on “{page.title}”</p>
                  <ul className="space-y-1.5">
                    {page.sections.map((s, i) => {
                      const meta = SECTION_META[s.type];
                      const Icon = meta.icon;
                      const active = s.id === selectedId;
                      return (
                        <li
                          key={s.id}
                          onClick={() => setSelectedId(s.id)}
                          className={`group flex cursor-pointer items-center gap-2.5 rounded-xl border p-2 transition ${active ? "border-brand-400 bg-brand-50 shadow-sm" : "border-slate-200 bg-white hover:border-brand-200"}`}
                        >
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.tint}`}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{sectionTitle(s) || meta.name}</span>
                            <span className="flex items-center gap-1 text-[11px] text-slate-500">
                              {meta.name}
                              {s.content.placeholder && (
                                <>
                                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" /> needs info
                                </>
                              )}
                            </span>
                          </span>
                          <span className="flex opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                            <IconButton label="Move up" disabled={i === 0} onClick={() => updateSections(moveItem(page.sections, i, -1))}>
                              <ArrowUp className="h-3.5 w-3.5" />
                            </IconButton>
                            <IconButton label="Move down" disabled={i === page.sections.length - 1} onClick={() => updateSections(moveItem(page.sections, i, 1))}>
                              <ArrowDown className="h-3.5 w-3.5" />
                            </IconButton>
                            <IconButton label="Remove section" danger onClick={() => void removeSection(s.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </IconButton>
                          </span>
                        </li>
                      );
                    })}
                    {page.sections.length === 0 && <li className="rounded-xl border border-dashed p-4 text-center text-xs text-slate-500">This page is empty. Add your first section.</li>}
                  </ul>

                  {adding ? (
                    <div className="mt-3 animate-pop-in space-y-1.5 rounded-2xl border border-brand-200 bg-brand-50/50 p-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="label">Add a section</span>
                        <button className="text-slate-400 hover:text-ink" aria-label="Close" onClick={() => setAdding(false)}>
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      {SECTION_TYPES.map((t) => {
                        const meta = SECTION_META[t];
                        const Icon = meta.icon;
                        return (
                          <button key={t} onClick={() => addSection(t)} className="flex w-full items-center gap-2.5 rounded-xl bg-white p-2 text-left shadow-sm transition hover:ring-2 hover:ring-brand-300">
                            <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${meta.tint}`}>
                              <Icon className="h-4 w-4" />
                            </span>
                            <span>
                              <span className="block text-sm font-semibold">{meta.name}</span>
                              <span className="block text-[11px] text-slate-500">{meta.help}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <button
                      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-200 py-2.5 text-sm font-semibold text-slate-500 transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-40"
                      disabled={page.sections.length >= 30}
                      onClick={() => setAdding(true)}
                    >
                      <Plus className="h-4 w-4" /> Add section
                    </button>
                  )}
                </div>
              </div>
            )}

            {tab === "style" && (
              <ThemePanel
                theme={theme}
                onChange={changeTheme}
              />
            )}

            {tab === "history" && <VersionsPanel siteId={site.id} draftVersionId={site.draftVersionId} publishedVersionId={site.publishedVersionId} onRestore={(c) => void restore(c)} />}
          </div>

          <p className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400">
            Tip: press <kbd className="rounded border bg-slate-50 px-1">Ctrl</kbd> + <kbd className="rounded border bg-slate-50 px-1">S</kbd> to save
          </p>
        </aside>

        {/* Canvas: live preview of the unsaved draft */}
        <main className="min-h-0 overflow-y-auto bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] bg-[length:18px_18px] p-6">
          {device === "mobile" ? (
            <div className="mx-auto w-[400px] rounded-[2.5rem] border-[10px] border-ink bg-ink shadow-2xl">
              <div className="mx-auto mb-1 h-5 w-28 rounded-b-2xl bg-ink" />
              <div className="h-[720px] overflow-y-auto rounded-[1.75rem] bg-white">{renderSite()}</div>
            </div>
          ) : (
            <div className="mx-auto max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
              <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
                <span className="mx-auto rounded-md bg-white px-3 py-0.5 text-[11px] text-slate-500 ring-1 ring-slate-200">
                  {site.subdomain}.siteryze.com{page.slug === "/" ? "" : page.slug}
                </span>
              </div>
              <ScaledFrame width={1200}>{renderSite()}</ScaledFrame>
            </div>
          )}
        </main>

        {/* Inspector */}
        <aside className="flex min-h-0 flex-col border-l border-slate-200 bg-white">
          {selected ? (
            <>
              <div className="flex items-center gap-3 border-b border-slate-100 p-4">
                {(() => {
                  const meta = SECTION_META[selected.type];
                  const Icon = meta.icon;
                  return (
                    <>
                      <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${meta.tint}`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="flex-1">
                        <p className="font-display font-extrabold">{meta.name}</p>
                        <p className="text-xs text-slate-500">{meta.help}</p>
                      </div>
                    </>
                  );
                })()}
                <button className="btn-ghost" aria-label="Close section" onClick={() => setSelectedId(null)}>
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                {aiStatus.data?.available && (
                  <AiEditBox key={`ai-${selected.id}`} siteId={site.id} section={selected} pageTitle={page.title} onApply={(changes) => applyRewrite(selected.id, changes)} />
                )}
                <SectionForm key={selected.id} section={selected} pages={content.pages.map((p) => ({ slug: p.slug, title: p.title }))} onChange={(next) => updateSections(page.sections.map((s) => (s.id === next.id ? next : s)), "typing")} />
              </div>
            </>
          ) : (
            <>
              <div className="border-b border-slate-100 p-4">
                <p className="font-display font-extrabold">Page settings</p>
                <p className="text-xs text-slate-500">Click any section in the preview to edit it.</p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <PageSettings
                  page={page}
                  onChange={updateCurrentPage}
                  takenSlugs={content.pages.filter((_, i) => i !== pageIndex).map((p) => p.slug)}
                  position={{ index: pageIndex, count: content.pages.length }}
                  onMove={movePage}
                  onDelete={() => void deletePage()}
                  seo={{
                    ...pageSeo(site.name, page, logoMediaId),
                    url: `${siteUrl(site.subdomain).replace(/\/$/, "")}${page.slug}`,
                    checklist: seoChecklist(site.name, content, page, logoMediaId),
                  }}
                />
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );

  function renderSite() {
    return (
      <SiteRenderer
        siteName={site.name}
        logoMediaId={logoMediaId}
        logoStyle={logoStyle}
        theme={theme!}
        pages={content!.pages}
        currentSlug={page.slug}
        onNavigate={goToPage}
        mode="preview"
        selectedSectionId={selectedId}
        onSelectSection={(sid) => {
          setSelectedId(sid);
          setTab("sections");
        }}
      />
    );
  }
}

/** A short title for the section list, taken from its own heading. */
function sectionTitle(s: Section): string {
  return s.type === "hero" ? s.content.title : s.content.heading;
}

/** Drops half-finished gallery rows (no image chosen) before saving. */
function cleaned(c: SiteContent): SiteContent {
  return {
    pages: c.pages.map((p) => ({
      ...p,
      sections: p.sections.map((s) => (s.type === "gallery" ? { ...s, content: { ...s.content, images: s.content.images.filter((img) => img.imageId) } } : s)),
    })),
  };
}

/** Turns a Zod path like pages.0.sections.2.content.title into "Home › section 3 › title". */
function describeIssue(content: SiteContent, path: PropertyKey[], message: string): string {
  const [root, pageIdx, , sectionIdx, , ...rest] = path;
  if (root !== "pages" || typeof pageIdx !== "number") return message;
  const p = content.pages[pageIdx];
  const parts = [p?.title ?? `page ${pageIdx + 1}`];
  if (typeof sectionIdx === "number") {
    const s = p?.sections[sectionIdx];
    parts.push(s ? SECTION_META[s.type].name : `section ${sectionIdx + 1}`);
  }
  const field = rest.filter((x) => typeof x === "string").join(".");
  if (field) parts.push(field);
  return `${parts.join(" › ")}: ${message}`;
}
