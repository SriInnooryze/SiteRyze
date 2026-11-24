import type { Page, Section } from "@siteryze/shared";
import type { CSSProperties, ReactNode } from "react";
import { mediaUrl } from "@/lib/api";

export type RenderMode = "preview" | "public";

interface Props {
  siteName: string;
  logoMediaId?: string | null;
  theme: Record<string, string>;
  pages: Page[];
  currentSlug: string;
  onNavigate?: (slug: string) => void;
  mode: RenderMode;
  /** Editor only: highlight a section and let the owner click to select it. */
  selectedSectionId?: string | null;
  onSelectSection?: (id: string) => void;
}

/**
 * Draws a site from section JSON. The same component serves the private preview
 * and (in Stage 4) the public site. React escapes all text, and only these known
 * section types can render, so stored content can never inject HTML or scripts.
 */
export function SiteRenderer({
  siteName,
  logoMediaId,
  theme,
  pages,
  currentSlug,
  onNavigate,
  mode,
  selectedSectionId,
  onSelectSection,
}: Props) {
  const page = pages.find((p) => p.slug === currentSlug) ?? pages[0];
  const style = {
    "--primary": theme.primary ?? "#111827",
    "--accent": theme.accent ?? "#2563eb",
    "--radius": theme.corners === "square" ? "2px" : "12px",
    fontFamily: theme.font === "serif" ? "Georgia, serif" : "system-ui, sans-serif",
  } as CSSProperties;

  return (
    <div style={style} className="text-gray-900">
      <nav className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-white" style={{ background: "var(--primary)" }}>
        <div className="flex items-center gap-3">
          {logoMediaId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(logoMediaId)} alt={`${siteName} logo`} className="h-10 w-auto max-w-[160px] rounded bg-white object-contain p-1" />
          ) : (
            mode === "preview" && (
              <span className="flex h-10 items-center rounded border border-dashed border-white/60 px-3 text-xs opacity-80">Your logo</span>
            )
          )}
          <span className="font-semibold">{siteName}</span>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          {pages.map((p) => (
            <button key={p.slug} onClick={() => onNavigate?.(p.slug)} className={p.slug === page.slug ? "underline" : "opacity-80"}>
              {p.title}
            </button>
          ))}
        </div>
      </nav>
      {page.sections.map((s) =>
        onSelectSection ? (
          <div
            key={s.id}
            onClick={() => onSelectSection(s.id)}
            className={`cursor-pointer ${s.id === selectedSectionId ? "ring-4 ring-inset ring-blue-500" : "hover:ring-2 hover:ring-inset hover:ring-blue-300"}`}
          >
            <SectionView section={s} mode={mode} />
          </div>
        ) : (
          <SectionView key={s.id} section={s} mode={mode} />
        ),
      )}
      <footer className="px-6 py-6 text-center text-xs text-gray-500">© {siteName}</footer>
    </div>
  );
}

function SectionView({ section, mode }: { section: Section; mode: RenderMode }) {
  const isPlaceholder = Boolean(section.content.placeholder);
  if (isPlaceholder && mode === "public") return null; // unfinished content never goes live

  const body = renderSection(section);
  if (!isPlaceholder) return body;
  return (
    <div className="relative outline-dashed outline-2 -outline-offset-4 outline-amber-400">
      <span className="absolute right-3 top-3 z-[1] rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
        Add your {labelFor(section.type)} · hidden on the live site
      </span>
      {body}
    </div>
  );
}

const labelFor = (type: Section["type"]) =>
  ({ hero: "headline", services: "details", about: "story", gallery: "photos", enquiryForm: "form text" })[type];

function renderSection(section: Section): ReactNode {
  switch (section.type) {
    case "hero": {
      const c = section.content;
      return (
        <section className="grid items-center gap-8 px-6 py-16 md:grid-cols-2">
          <div>
            <h1 className="text-3xl font-bold md:text-4xl">{c.title}</h1>
            <p className="mt-4 text-gray-600">{c.text}</p>
            <span className="mt-6 inline-block px-5 py-3 text-sm font-medium text-white" style={{ background: "var(--accent)", borderRadius: "var(--radius)" }}>
              {c.buttonText}
            </span>
          </div>
          {c.imageId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mediaUrl(c.imageId)} alt="" className="w-full object-cover" style={{ borderRadius: "var(--radius)" }} />
          ) : (
            <div className="aspect-video bg-gray-100" style={{ borderRadius: "var(--radius)" }} />
          )}
        </section>
      );
    }
    case "services": {
      const c = section.content;
      return (
        <section className="bg-gray-50 px-6 py-12">
          <h2 className="text-2xl font-semibold">{c.heading}</h2>
          {c.intro && <p className="mt-2 text-gray-600">{c.intro}</p>}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.items.map((item, i) => (
              <div key={i} className="border bg-white p-4" style={{ borderRadius: "var(--radius)" }}>
                <h3 className="font-medium">{item.title}</h3>
                <p className="mt-1 text-sm text-gray-600">{item.description}</p>
              </div>
            ))}
          </div>
        </section>
      );
    }
    case "about": {
      const c = section.content;
      return (
        <section className="px-6 py-12">
          <h2 className="text-2xl font-semibold">{c.heading}</h2>
          <p className="mt-3 whitespace-pre-line text-gray-700">{c.text}</p>
          {c.highlights.length > 0 && (
            <ul className="mt-4 list-disc space-y-1 pl-5 text-gray-700">
              {c.highlights.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          )}
        </section>
      );
    }
    case "gallery": {
      const c = section.content;
      return (
        <section className="px-6 py-12">
          <h2 className="text-2xl font-semibold">{c.heading}</h2>
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
            {c.images.length === 0
              ? [0, 1, 2].map((i) => <div key={i} className="aspect-square bg-gray-100" style={{ borderRadius: "var(--radius)" }} />)
              : c.images.filter((img) => img.imageId).map((img) => (
                  <figure key={img.imageId}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={mediaUrl(img.imageId)} alt={img.caption} className="aspect-square w-full object-cover" style={{ borderRadius: "var(--radius)" }} />
                    {img.caption && <figcaption className="mt-1 text-xs text-gray-500">{img.caption}</figcaption>}
                  </figure>
                ))}
          </div>
        </section>
      );
    }
    case "enquiryForm": {
      const c = section.content;
      return (
        <section className="bg-gray-50 px-6 py-12">
          <h2 className="text-2xl font-semibold">{c.heading}</h2>
          {c.text && <p className="mt-2 text-gray-600">{c.text}</p>}
          {/* Submitting goes live in Stage 4 (public enquiry endpoint). */}
          <form className="mt-6 grid max-w-lg gap-3" onSubmit={(e) => e.preventDefault()}>
            {c.fields.map((f) =>
              f === "message" ? (
                <textarea key={f} placeholder="Message" rows={4} className="input" disabled />
              ) : (
                <input key={f} placeholder={f[0].toUpperCase() + f.slice(1)} className="input" disabled />
              ),
            )}
            <span className="w-fit px-5 py-2 text-sm font-medium text-white" style={{ background: "var(--accent)", borderRadius: "var(--radius)" }}>
              {c.buttonText}
            </span>
          </form>
        </section>
      );
    }
  }
}
