"use client";

import { ENQUIRY_FIELDS, RESERVED_SLUGS, type Page, type Section } from "@siteryze/shared";
import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { useState } from "react";
import { ImagePicker } from "./ImagePicker";
import { ListEditor, TextArea, TextInput } from "./fields";

/**
 * Form for one section. Max lengths match the Zod schemas in @siteryze/shared,
 * so what the owner types here always passes validation on save.
 * Any edit clears `placeholder`: the owner has now supplied this content.
 */
export function SectionForm({ section, onChange }: { section: Section; onChange: (next: Section) => void }) {
  // Generic over the section type so each case keeps its own content shape.
  function update<S extends Section>(s: S, content: Partial<S["content"]>) {
    const merged = { ...s.content, ...content };
    delete merged.placeholder;
    onChange({ ...s, content: merged } as Section);
  }

  return (
    <div className="space-y-5">
      {section.content.placeholder && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          This section is hidden on your live site until you edit it. Starter text is only a guide: replace it with your real details.
        </p>
      )}
      {renderFields()}
    </div>
  );

  function renderFields() {
    switch (section.type) {
      case "hero": {
        const s = section;
        const c = s.content;
        return (
          <>
            <TextInput label="Headline" value={c.title} max={120} onChange={(title) => update(s, { title })} />
            <TextArea label="Text" value={c.text} max={400} onChange={(text) => update(s, { text })} />
            <TextInput label="Button text" value={c.buttonText} max={40} onChange={(buttonText) => update(s, { buttonText })} />
            <ImagePicker value={c.imageId} onChange={(imageId) => update(s, { imageId })} />
          </>
        );
      }
      case "services": {
        const s = section;
        const c = s.content;
        return (
          <>
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <TextArea label="Intro" value={c.intro} max={400} onChange={(intro) => update(s, { intro })} />
            <ListEditor
              label="Items"
              items={c.items}
              max={12}
              addLabel="Add item"
              makeItem={() => ({ title: "New item", description: "" })}
              onChange={(items) => update(s, { items })}
              renderItem={(item, set) => (
                <>
                  <TextInput label="Title" value={item.title} max={80} onChange={(title) => set({ ...item, title })} />
                  <TextArea label="Description" value={item.description} max={300} rows={2} onChange={(description) => set({ ...item, description })} />
                </>
              )}
            />
          </>
        );
      }
      case "about": {
        const s = section;
        const c = s.content;
        return (
          <>
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <TextArea label="Text" value={c.text} max={2000} rows={6} onChange={(text) => update(s, { text })} />
            <ListEditor
              label="Highlights"
              items={c.highlights}
              max={6}
              addLabel="Add highlight"
              makeItem={() => "New highlight"}
              onChange={(highlights) => update(s, { highlights })}
              renderItem={(h, set) => <TextInput label="Highlight" value={h} max={120} onChange={set} />}
            />
          </>
        );
      }
      case "gallery": {
        const s = section;
        const c = s.content;
        return (
          <>
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <ListEditor
              label="Images"
              items={c.images}
              max={24}
              addLabel="Add image"
              makeItem={() => ({ imageId: "", caption: "" })}
              onChange={(images) => update(s, { images })}
              renderItem={(img, set) => (
                <>
                  <ImagePicker value={img.imageId || null} onChange={(id) => set({ ...img, imageId: id ?? "" })} />
                  <TextInput label="Caption" value={img.caption} max={120} onChange={(caption) => set({ ...img, caption })} />
                </>
              )}
            />
          </>
        );
      }
      case "enquiryForm": {
        const s = section;
        const c = s.content;
        return (
          <>
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <TextArea label="Text" value={c.text} max={300} onChange={(text) => update(s, { text })} />
            <fieldset className="space-y-1">
              <span className="text-xs font-medium text-gray-700">Fields</span>
              <div className="flex flex-wrap gap-3 text-sm">
                {ENQUIRY_FIELDS.map((f) => (
                  <label key={f} className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={c.fields.includes(f)}
                      onChange={(e) => update(s, { fields: e.target.checked ? ENQUIRY_FIELDS.filter((x) => x === f || c.fields.includes(x)) : c.fields.filter((x) => x !== f) })}
                    />
                    {f}
                  </label>
                ))}
              </div>
              {!c.fields.includes("email") && !c.fields.includes("phone") && <p className="text-xs text-red-600">Keep email or phone, or nobody can reply.</p>}
            </fieldset>
            <TextInput label="Button text" value={c.buttonText} max={40} onChange={(buttonText) => update(s, { buttonText })} />
          </>
        );
      }
    }
  }
}

/** Page title and search-engine settings, shown when no section is selected. */
export function PageSettings({
  page,
  onChange,
  takenSlugs,
  position,
  onMove,
  onDelete,
}: {
  page: Page;
  onChange: (next: Page) => void;
  takenSlugs: string[];
  position: { index: number; count: number };
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}) {
  const isHome = page.slug === "/";
  return (
    <div className="space-y-5">
      <TextInput label="Menu title" value={page.title} max={60} onChange={(title) => onChange({ ...page, title })} />

      {isHome ? (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">This is your home page. Its address is always “/”.</p>
      ) : (
        <AddressField key={page.slug} slug={page.slug} takenSlugs={takenSlugs} onChange={(slug) => onChange({ ...page, slug })} />
      )}

      <div>
        <p className="label mb-2">Position in the menu</p>
        <div className="flex gap-2">
          <button type="button" className="btn-outline btn-sm flex-1" disabled={position.index === 0} onClick={() => onMove(-1)}>
            <ArrowLeft className="h-3.5 w-3.5" /> Move left
          </button>
          <button type="button" className="btn-outline btn-sm flex-1" disabled={position.index === position.count - 1} onClick={() => onMove(1)}>
            Move right <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 p-4">
        <p className="label mb-3">How this page looks on Google</p>
        <div className="mb-4 rounded-xl bg-slate-50 p-3">
          <p className="truncate text-sm font-medium text-[#1a0dab]">{page.seo.title || page.title}</p>
          <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{page.seo.description || "Add a short description so people know what this page is about."}</p>
        </div>
        <div className="space-y-4">
          <TextInput label="Search title" value={page.seo.title} max={70} onChange={(title) => onChange({ ...page, seo: { ...page.seo, title } })} />
          <TextArea label="Search description" value={page.seo.description} max={160} onChange={(description) => onChange({ ...page, seo: { ...page.seo, description } })} />
        </div>
      </div>

      {!isHome && (
        <button type="button" className="btn-ghost w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={onDelete}>
          <Trash2 className="h-4 w-4" /> Delete this page
        </button>
      )}
    </div>
  );
}

/**
 * Page address editor. Only valid, unused addresses are applied, so two pages can
 * never share an address; anything else shows a hint and waits.
 */
function AddressField({ slug, takenSlugs, onChange }: { slug: string; takenSlugs: string[]; onChange: (slug: string) => void }) {
  const [value, setValue] = useState(slug.slice(1));
  const candidate = `/${value}`;
  const error = !value
    ? "Enter an address"
    : !/^[a-z0-9-]+$/.test(value)
      ? "Use lowercase letters, numbers and hyphens"
      : RESERVED_SLUGS.includes(candidate)
        ? "That address is reserved"
        : takenSlugs.includes(candidate)
          ? "Another page already uses this address"
          : "";

  return (
    <div className="space-y-1">
      <span className="label">Page address</span>
      <div className={`flex items-stretch overflow-hidden rounded-xl border bg-white shadow-sm ${error ? "border-rose-300" : "border-slate-200 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100"}`}>
        <span className="flex items-center border-r border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-500">/</span>
        <input
          className="min-w-0 flex-1 px-3 py-2.5 text-sm outline-none"
          value={value}
          maxLength={59}
          onChange={(e) => {
            const next = e.target.value.toLowerCase().replace(/\s+/g, "-");
            setValue(next);
            const nextSlug = `/${next}`;
            if (next && /^[a-z0-9-]+$/.test(next) && !RESERVED_SLUGS.includes(nextSlug) && !takenSlugs.includes(nextSlug)) onChange(nextSlug);
          }}
        />
      </div>
      {error ? <p className="text-xs text-rose-600">{error}</p> : <p className="text-xs text-slate-500">Changing it updates the menu links automatically.</p>}
    </div>
  );
}
