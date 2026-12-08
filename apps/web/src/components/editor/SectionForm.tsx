"use client";

import { RESERVED_SLUGS, writtenDescription, type Page, type SeoCheck, type Section } from "@siteryze/shared";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Trash2 } from "lucide-react";
import { mediaUrl } from "@/lib/media";
import { useState } from "react";
import { FormFieldsEditor } from "./FormFieldsEditor";
import { ImagePicker } from "./ImagePicker";
import { ListEditor, TextArea, TextInput } from "./fields";

/**
 * Form for one section. Max lengths match the Zod schemas in @siteryze/shared,
 * so what the owner types here always passes validation on save.
 * Any edit clears `placeholder`: the owner has now supplied this content.
 */
export function SectionForm({
  section,
  onChange,
  pages = [],
}: {
  section: Section;
  onChange: (next: Section) => void;
  /** The site's pages, for "button goes to" choices. */
  pages?: { slug: string; title: string }[];
}) {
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
            <FormFieldsEditor fields={c.fields} onChange={(fields) => update(s, { fields })} />
            <TextInput label="Button text" value={c.buttonText} max={40} onChange={(buttonText) => update(s, { buttonText })} />
          </>
        );
      }
      case "testimonials": {
        const s = section;
        const c = s.content;
        return (
          <>
            <FactsNote what="quotes" />
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <ListEditor
              label="Quotes"
              items={c.items}
              max={9}
              addLabel="Add a quote"
              makeItem={() => ({ quote: "", name: "", role: "" })}
              onChange={(items) => update(s, { items })}
              renderItem={(item, set) => (
                <>
                  <TextArea label="What they said" value={item.quote} max={400} rows={3} onChange={(quote) => set({ ...item, quote })} />
                  <TextInput label="Name" value={item.name} max={80} onChange={(name) => set({ ...item, name })} />
                  <TextInput label="Role or company (optional)" value={item.role} max={80} onChange={(role) => set({ ...item, role })} />
                </>
              )}
            />
          </>
        );
      }
      case "faq": {
        const s = section;
        const c = s.content;
        return (
          <>
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <TextArea label="Intro (optional)" value={c.intro} max={300} onChange={(intro) => update(s, { intro })} />
            <ListEditor
              label="Questions"
              items={c.items}
              max={15}
              addLabel="Add a question"
              makeItem={() => ({ question: "", answer: "" })}
              onChange={(items) => update(s, { items })}
              renderItem={(item, set) => (
                <>
                  <TextInput label="Question" value={item.question} max={160} onChange={(question) => set({ ...item, question })} />
                  <TextArea label="Answer" value={item.answer} max={800} rows={3} onChange={(answer) => set({ ...item, answer })} />
                </>
              )}
            />
          </>
        );
      }
      case "pricing": {
        const s = section;
        const c = s.content;
        return (
          <>
            <FactsNote what="prices" />
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <TextArea label="Intro (optional)" value={c.intro} max={300} onChange={(intro) => update(s, { intro })} />
            <ListEditor
              label="Plans"
              items={c.plans}
              max={4}
              addLabel="Add a plan"
              makeItem={() => ({ name: "", price: "", period: "", features: [], highlighted: false, buttonText: "Choose plan" })}
              onChange={(plans) => update(s, { plans })}
              renderItem={(plan, set) => (
                <>
                  <TextInput label="Plan name" value={plan.name} max={60} onChange={(name) => set({ ...plan, name })} />
                  <div className="grid grid-cols-2 gap-2">
                    <TextInput label="Price" value={plan.price} max={30} onChange={(price) => set({ ...plan, price })} />
                    <TextInput label="Per (optional)" value={plan.period} max={30} onChange={(period) => set({ ...plan, period })} />
                  </div>
                  <TextArea
                    label="Included (one per line)"
                    value={plan.features.join("\n")}
                    max={8 * 101}
                    rows={4}
                    onChange={(v) => set({ ...plan, features: v.split("\n").slice(0, 8).map((f) => f.slice(0, 100)) })}
                  />
                  <TextInput label="Button text" value={plan.buttonText} max={30} onChange={(buttonText) => set({ ...plan, buttonText })} />
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={plan.highlighted} onChange={(e) => set({ ...plan, highlighted: e.target.checked })} />
                    Highlight as most popular
                  </label>
                </>
              )}
            />
          </>
        );
      }
      case "stats": {
        const s = section;
        const c = s.content;
        return (
          <>
            <FactsNote what="numbers" />
            <TextInput label="Heading (optional)" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <ListEditor
              label="Numbers"
              items={c.items}
              max={4}
              addLabel="Add a number"
              makeItem={() => ({ value: "", label: "" })}
              onChange={(items) => update(s, { items })}
              renderItem={(item, set) => (
                <div className="grid grid-cols-[1fr_2fr] gap-2">
                  <TextInput label="Number" value={item.value} max={20} onChange={(value) => set({ ...item, value })} />
                  <TextInput label="What it means" value={item.label} max={60} onChange={(label) => set({ ...item, label })} />
                </div>
              )}
            />
            <p className="text-xs text-slate-500">Examples: “25+” years in business, “500” projects delivered, “4.9★” average rating.</p>
          </>
        );
      }
      case "cta": {
        const s = section;
        const c = s.content;
        return (
          <>
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <TextArea label="Text (optional)" value={c.text} max={300} onChange={(text) => update(s, { text })} />
            <TextInput label="Button text" value={c.buttonText} max={40} onChange={(buttonText) => update(s, { buttonText })} />
            <label className="block space-y-1.5">
              <span className="label">Button goes to</span>
              <select className="input" value={c.buttonPage} onChange={(e) => update(s, { buttonPage: e.target.value })}>
                {!pages.some((p) => p.slug === c.buttonPage) && <option value={c.buttonPage}>{c.buttonPage} (page not found)</option>}
                {pages.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title} ({p.slug})
                  </option>
                ))}
              </select>
            </label>
          </>
        );
      }
      case "location": {
        const s = section;
        const c = s.content;
        return (
          <>
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <TextArea label="Address" value={c.address} max={300} rows={3} onChange={(address) => update(s, { address })} />
            <div className="grid grid-cols-2 gap-2">
              <TextInput label="Phone" value={c.phone} max={30} onChange={(phone) => update(s, { phone })} />
              <TextInput label="Email" value={c.email} max={200} onChange={(email) => update(s, { email })} />
            </div>
            <ListEditor
              label="Opening hours"
              items={c.hours}
              max={7}
              addLabel="Add hours"
              makeItem={() => ({ days: "", time: "" })}
              onChange={(hours) => update(s, { hours })}
              renderItem={(h, set) => (
                <div className="grid grid-cols-2 gap-2">
                  <TextInput label="Days" value={h.days} max={40} onChange={(days) => set({ ...h, days })} />
                  <TextInput label="Time" value={h.time} max={40} onChange={(time) => set({ ...h, time })} />
                </div>
              )}
            />
            {c.address && <p className="text-xs text-slate-500">Visitors get an “Open in Google Maps” link for this address.</p>}
          </>
        );
      }
      case "team": {
        const s = section;
        const c = s.content;
        return (
          <>
            <FactsNote what="people" />
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <TextArea label="Intro (optional)" value={c.intro} max={300} onChange={(intro) => update(s, { intro })} />
            <ListEditor
              label="People"
              items={c.people}
              max={12}
              addLabel="Add a person"
              makeItem={() => ({ name: "", role: "", bio: "", imageId: null })}
              onChange={(people) => update(s, { people })}
              renderItem={(person, set) => (
                <>
                  <TextInput label="Name" value={person.name} max={80} onChange={(name) => set({ ...person, name })} />
                  <TextInput label="Role" value={person.role} max={80} onChange={(role) => set({ ...person, role })} />
                  <TextArea label="Short bio (optional)" value={person.bio} max={300} rows={2} onChange={(bio) => set({ ...person, bio })} />
                  <ImagePicker label="Photo" value={person.imageId} onChange={(imageId) => set({ ...person, imageId })} />
                </>
              )}
            />
          </>
        );
      }
      case "steps": {
        const s = section;
        const c = s.content;
        return (
          <>
            <TextInput label="Heading" value={c.heading} max={80} onChange={(heading) => update(s, { heading })} />
            <TextArea label="Intro (optional)" value={c.intro} max={300} onChange={(intro) => update(s, { intro })} />
            <ListEditor
              label="Steps"
              items={c.items}
              max={8}
              addLabel="Add a step"
              makeItem={() => ({ title: "", description: "" })}
              onChange={(items) => update(s, { items })}
              renderItem={(item, set) => (
                <>
                  <TextInput label="Step" value={item.title} max={80} onChange={(title) => set({ ...item, title })} />
                  <TextArea label="What happens" value={item.description} max={300} rows={2} onChange={(description) => set({ ...item, description })} />
                </>
              )}
            />
            <p className="text-xs text-slate-500">Example: “Site visit”, “Detailed quote”, “Installation”, “Handover and support”.</p>
          </>
        );
      }
    }
  }
}

/** Reminder of the content rule: never publish made-up facts. */
function FactsNote({ what }: { what: string }) {
  return (
    <p className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
      Only add real {what}. Made-up {what} can mislead customers and break advertising rules.
    </p>
  );
}

/** Page title and search-engine settings, shown when no section is selected. */
export function PageSettings({
  page,
  onChange,
  takenSlugs,
  position,
  onMove,
  onDelete,
  seo,
}: {
  page: Page;
  onChange: (next: Page) => void;
  takenSlugs: string[];
  position: { index: number; count: number };
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
  /** What Google and social apps will show, plus the checklist. */
  seo?: SeoInfo;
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

      {seo && <SeoPanel page={page} onChange={onChange} seo={seo} />}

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

export interface SeoInfo {
  title: string;
  description: string;
  imageId: string | null;
  url: string;
  checklist: SeoCheck[];
}

/** Search and social settings with live previews and a plain-language checklist. */
function SeoPanel({ page, onChange, seo }: { page: Page; onChange: (next: Page) => void; seo: SeoInfo }) {
  const done = seo.checklist.filter((c) => c.ok).length;
  const host = seo.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 p-4">
        <p className="label mb-3">On Google</p>
        <div className="mb-4 rounded-xl bg-slate-50 p-3">
          <p className="truncate text-[11px] text-slate-500">{host}</p>
          <p className="truncate text-sm font-medium text-[#1a0dab]">{seo.title}</p>
          <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{seo.description || "No description yet. Google will pick some text from the page."}</p>
        </div>
        <div className="space-y-4">
          <TextInput
            label="Search title"
            value={page.seo.title}
            max={70}
            hint={`Shown in Google and the browser tab. Empty = “${seo.title}”.`}
            onChange={(title) => onChange({ ...page, seo: { ...page.seo, title } })}
          />
          <TextArea label="Search description" value={writtenDescription(page)} max={160} onChange={(description) => onChange({ ...page, seo: { ...page.seo, description } })} />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 p-4">
        <p className="label mb-3">When shared on WhatsApp, LinkedIn, Facebook</p>
        <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {seo.imageId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(seo.imageId)} alt="" className="aspect-[1.91/1] w-full bg-slate-100 object-cover" />
          ) : (
            <div className="flex aspect-[1.91/1] items-center justify-center bg-slate-100 text-xs text-slate-400">No image</div>
          )}
          <div className="border-t border-slate-100 bg-slate-50 p-3">
            <p className="text-[10px] uppercase tracking-wide text-slate-400">{host}</p>
            <p className="truncate text-sm font-bold">{seo.title}</p>
            {seo.description && <p className="line-clamp-1 text-xs text-slate-500">{seo.description}</p>}
          </div>
        </div>
        <ImagePicker label="Share image (optional)" value={page.seo.image ?? null} onChange={(image) => onChange({ ...page, seo: { ...page.seo, image } })} />
        <p className="mt-1 text-xs text-slate-500">If empty, the banner photo is used, then your logo.</p>
      </div>

      <div className="rounded-2xl border border-slate-200 p-4">
        <p className="mb-3 flex items-center justify-between">
          <span className="label">SEO checklist</span>
          <span className={`badge ${done === seo.checklist.length ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
            {done}/{seo.checklist.length}
          </span>
        </p>
        <ul className="space-y-2.5">
          {seo.checklist.map((c) => (
            <li key={c.label} className="flex items-start gap-2.5">
              {c.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />}
              <span>
                <span className={`block text-sm font-semibold ${c.ok ? "text-slate-500" : ""}`}>{c.label}</span>
                {!c.ok && <span className="block text-xs text-slate-500">{c.tip}</span>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
