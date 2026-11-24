"use client";

import { ENQUIRY_FIELDS, SECTION_LABELS, type Page, type Section } from "@siteryze/shared";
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
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{SECTION_LABELS[section.type]}</h3>
        {section.content.placeholder && <span className="rounded bg-amber-100 px-2 text-xs text-amber-800">hidden until edited</span>}
      </div>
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
    <div className="space-y-4">
      <h3 className="font-semibold">Page: {page.title}</h3>
      <TextInput label="Menu title" value={page.title} max={60} onChange={(title) => onChange({ ...page, title })} />
      <TextInput label="Search title (SEO)" value={page.seo.title} max={70} hint="Shown in Google results and the browser tab." onChange={(title) => onChange({ ...page, seo: { ...page.seo, title } })} />
      <TextArea label="Search description (SEO)" value={page.seo.description} max={160} onChange={(description) => onChange({ ...page, seo: { ...page.seo, description } })} />
      <p className="text-xs text-gray-500">Click a section in the preview, or in the list, to edit it.</p>
    </div>
  );
}
