"use client";

import { ENQUIRY_FIELDS, type Page, type Section } from "@siteryze/shared";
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
export function PageSettings({ page, onChange }: { page: Page; onChange: (next: Page) => void }) {
  return (
    <div className="space-y-5">
      <TextInput label="Menu title" value={page.title} max={60} onChange={(title) => onChange({ ...page, title })} />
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
    </div>
  );
}
