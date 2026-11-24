"use client";

import {
  SECTION_LABELS,
  SECTION_TYPES,
  moveItem,
  newSection,
  siteContentSchema,
  themeSchema,
  type Page,
  type Section,
  type SectionType,
  type SiteContent,
  type Theme,
} from "@siteryze/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { PageSettings, SectionForm } from "@/components/editor/SectionForm";
import { ThemePanel } from "@/components/editor/ThemePanel";
import { VersionsPanel } from "@/components/editor/VersionsPanel";
import { IconButton } from "@/components/editor/fields";
import { RequireAuth } from "@/components/RequireAuth";
import { SiteRenderer } from "@/components/site/SiteRenderer";
import { api, errorMessage } from "@/lib/api";
import type { SiteDetail } from "@/lib/types";

export default function EditorPage() {
  return (
    <RequireAuth>
      <Editor />
    </RequireAuth>
  );
}

/**
 * Stage 3 editor. The whole site is edited in memory as JSON; "Save draft" sends it
 * to the API, which validates it and stores a new version. Nothing here is public
 * until "Publish".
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
  const [mobile, setMobile] = useState(false);
  const [newType, setNewType] = useState<SectionType>("services");

  // Load the saved draft into the editor once.
  useEffect(() => {
    if (detail.data?.draft && content === null) {
      setContent(detail.data.draft.content);
      setTheme(detail.data.site.theme as unknown as Theme);
    }
  }, [detail.data, content]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const allSectionIds = useMemo(() => content?.pages.flatMap((p) => p.sections.map((s) => s.id)) ?? [], [content]);

  if (detail.isLoading || (detail.data?.draft && !content)) return <p className="p-8 text-sm text-gray-500">Loading editor…</p>;
  if (detail.error) return <p className="p-8 text-sm text-red-600">{errorMessage(detail.error)}</p>;
  if (!detail.data || !content || !theme) return <p className="p-8 text-sm text-gray-500">This site has no draft yet.</p>;

  const { site, logoMediaId } = detail.data;
  const page = content.pages.find((p) => p.slug === slug) ?? content.pages[0];
  const pageIndex = content.pages.indexOf(page);
  const selected = page.sections.find((s) => s.id === selectedId) ?? null;
  const isLive = Boolean(site.publishedVersionId) && site.publishedVersionId === site.draftVersionId && !dirty;

  function change(next: SiteContent) {
    setContent(next);
    setDirty(true);
    setProblems([]);
  }

  function updatePage(next: Page) {
    change({ ...content!, pages: content!.pages.map((p, i) => (i === pageIndex ? next : p)) });
  }

  function updateSections(sections: Section[]) {
    updatePage({ ...page, sections });
  }

  function addSection() {
    const section = newSection(newType, allSectionIds);
    updateSections([...page.sections, section]);
    setSelectedId(section.id);
  }

  function removeSection(sectionId: string) {
    if (!window.confirm("Remove this section? You can get it back from Version history until you save over it.")) return;
    updateSections(page.sections.filter((s) => s.id !== sectionId));
    if (selectedId === sectionId) setSelectedId(null);
  }

  /** Drops half-finished gallery rows (no image chosen) before saving. */
  function cleaned(c: SiteContent): SiteContent {
    return {
      pages: c.pages.map((p) => ({
        ...p,
        sections: p.sections.map((s) =>
          s.type === "gallery" ? { ...s, content: { ...s.content, images: s.content.images.filter((img) => img.imageId) } } : s,
        ),
      })),
    };
  }

  /** Validates in the browser first, with the same Zod schema the API uses. */
  async function save(): Promise<boolean> {
    const toSave = cleaned(content!);
    const checked = siteContentSchema.safeParse(toSave);
    const themeChecked = themeSchema.safeParse(theme);
    if (!checked.success || !themeChecked.success) {
      const issues = [...(checked.error?.issues ?? []), ...(themeChecked.error?.issues ?? [])];
      setProblems(issues.slice(0, 5).map((i) => describeIssue(toSave, i.path, i.message)));
      return false;
    }
    setBusy("saving");
    try {
      await api.put(`/sites/${id}/draft`, { content: toSave, theme });
      setContent(toSave);
      setDirty(false);
      await Promise.all([qc.invalidateQueries({ queryKey: ["site", id] }), qc.invalidateQueries({ queryKey: ["versions", id] })]);
      return true;
    } catch (err) {
      setProblems([errorMessage(err)]);
      return false;
    } finally {
      setBusy("");
    }
  }

  async function publish() {
    if (dirty && !(await save())) return;
    setBusy("publishing");
    try {
      await api.post(`/sites/${id}/publish`);
      await Promise.all([qc.invalidateQueries({ queryKey: ["site", id] }), qc.invalidateQueries({ queryKey: ["versions", id] })]);
    } catch (err) {
      setProblems([errorMessage(err)]);
    } finally {
      setBusy("");
    }
  }

  function restore(restored: SiteContent) {
    if (dirty && !window.confirm("Discard your unsaved changes and load this version?")) return;
    setContent(restored);
    setDirty(true);
    setSelectedId(null);
    if (!restored.pages.some((p) => p.slug === slug)) setSlug("/");
  }

  return (
    <div className="flex h-screen flex-col">
      {/* Top bar */}
      <header className="flex flex-wrap items-center gap-3 border-b bg-white px-4 py-2 text-sm">
        <Link href="/dashboard" className="underline">
          ← Sites
        </Link>
        <span className="font-semibold">{site.name}</span>
        <span className="text-gray-500">{site.subdomain}.siteryze.com</span>
        <span className={`rounded px-2 ${dirty ? "bg-amber-100 text-amber-800" : isLive ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"}`}>
          {dirty ? "Unsaved changes" : isLive ? "Live" : "Saved draft (not live)"}
        </span>
        <div className="ml-auto flex gap-2">
          <button className="btn-outline py-1" onClick={() => setMobile((m) => !m)}>
            {mobile ? "Desktop" : "Mobile"} view
          </button>
          <button className="btn-outline py-1" disabled={!dirty || busy !== ""} onClick={save}>
            {busy === "saving" ? "Saving…" : "Save draft"}
          </button>
          <button className="btn py-1" disabled={isLive || busy !== ""} onClick={publish}>
            {busy === "publishing" ? "Publishing…" : dirty ? "Save & publish" : "Publish"}
          </button>
        </div>
      </header>
      {problems.length > 0 && (
        <div className="border-b bg-red-50 px-4 py-2 text-sm text-red-700">
          <strong>Can't save yet:</strong>
          <ul className="list-disc pl-5">
            {problems.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[260px_1fr_340px]">
        {/* Left: pages, sections, theme, history */}
        <aside className="space-y-5 overflow-y-auto border-r bg-white p-3">
          <Panel title="Page">
            <select
              className="input py-1"
              value={page.slug}
              onChange={(e) => {
                setSlug(e.target.value);
                setSelectedId(null);
              }}
            >
              {content.pages.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.title} ({p.slug})
                </option>
              ))}
            </select>
          </Panel>

          <Panel title="Sections">
            <ul className="space-y-1">
              {page.sections.map((s, i) => (
                <li key={s.id} className={`rounded border p-1.5 text-sm ${s.id === selectedId ? "border-blue-500 bg-blue-50" : ""}`}>
                  <button className="block w-full text-left" onClick={() => setSelectedId(s.id)}>
                    {SECTION_LABELS[s.type].split(" (")[0]}
                    {s.content.placeholder && <span className="ml-1 text-xs text-amber-700">· needs info</span>}
                  </button>
                  <div className="mt-1 flex gap-1 text-xs">
                    <IconButton label="Move up" disabled={i === 0} onClick={() => updateSections(moveItem(page.sections, i, -1))}>
                      ↑
                    </IconButton>
                    <IconButton label="Move down" disabled={i === page.sections.length - 1} onClick={() => updateSections(moveItem(page.sections, i, 1))}>
                      ↓
                    </IconButton>
                    <IconButton label="Remove section" onClick={() => removeSection(s.id)}>
                      Remove
                    </IconButton>
                  </div>
                </li>
              ))}
              {page.sections.length === 0 && <li className="text-xs text-gray-500">This page has no sections.</li>}
            </ul>
            <div className="mt-2 flex gap-1">
              <select className="input py-1 text-xs" value={newType} onChange={(e) => setNewType(e.target.value as SectionType)}>
                {SECTION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {SECTION_LABELS[t]}
                  </option>
                ))}
              </select>
              <button className="btn px-2 py-1" disabled={page.sections.length >= 30} onClick={addSection}>
                Add
              </button>
            </div>
          </Panel>

          <Panel title="Colours and style">
            <ThemePanel
              theme={theme}
              onChange={(t) => {
                setTheme(t);
                setDirty(true);
              }}
            />
          </Panel>

          <Panel title="Version history">
            <VersionsPanel siteId={site.id} draftVersionId={site.draftVersionId} publishedVersionId={site.publishedVersionId} onRestore={restore} />
          </Panel>
        </aside>

        {/* Middle: live preview of the unsaved draft */}
        <main className="overflow-y-auto bg-gray-200 p-4">
          <div className={`mx-auto bg-white shadow ${mobile ? "w-[390px]" : "w-full"}`}>
            <SiteRenderer
              siteName={site.name}
              logoMediaId={logoMediaId}
              theme={theme}
              pages={content.pages}
              currentSlug={page.slug}
              onNavigate={(s) => {
                setSlug(s);
                setSelectedId(null);
              }}
              mode="preview"
              selectedSectionId={selectedId}
              onSelectSection={setSelectedId}
            />
          </div>
        </main>

        {/* Right: form for the selected section, or page settings */}
        <aside className="overflow-y-auto border-l bg-white p-4">
          {selected ? (
            <>
              <button className="mb-3 text-xs text-gray-500 underline" onClick={() => setSelectedId(null)}>
                ← Page settings
              </button>
              <SectionForm
                key={selected.id}
                section={selected}
                onChange={(next) => updateSections(page.sections.map((s) => (s.id === next.id ? next : s)))}
              />
            </>
          ) : (
            <PageSettings page={page} onChange={updatePage} />
          )}
        </aside>
      </div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</h2>
      {children}
    </section>
  );
}

/** Turns a Zod path like pages.0.sections.2.content.title into "Home › section 3 › title". */
function describeIssue(content: SiteContent, path: PropertyKey[], message: string): string {
  const [root, pageIdx, , sectionIdx, , ...rest] = path;
  if (root !== "pages" || typeof pageIdx !== "number") return message;
  const p = content.pages[pageIdx];
  const parts = [p?.title ?? `page ${pageIdx + 1}`];
  if (typeof sectionIdx === "number") parts.push(`section ${sectionIdx + 1}`);
  const field = rest.filter((x) => typeof x === "string").join(".");
  if (field) parts.push(field);
  return `${parts.join(" › ")}: ${message}`;
}
