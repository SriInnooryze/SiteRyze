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
 * Draws a site from section JSON. The same component serves the editor, the private
 * preview and (Stage 4) the public site. React escapes all text, and only these known
 * section types can render, so stored content can never inject HTML or scripts.
 *
 * Layout uses container queries (@container / @2xl:), not screen width, so the editor's
 * phone frame shows the real mobile layout even on a laptop screen.
 */
export function SiteRenderer({ siteName, logoMediaId, theme, pages, currentSlug, onNavigate, mode, selectedSectionId, onSelectSection }: Props) {
  const page = pages.find((p) => p.slug === currentSlug) ?? pages[0];
  const contactPage = pages.find((p) => p.sections.some((s) => s.type === "enquiryForm") && p.slug !== "/") ?? pages.find((p) => p.slug === "/contact");
  const style = {
    "--primary": theme.primary ?? "#111827",
    "--accent": theme.accent ?? "#8b5cf6",
    "--radius": theme.corners === "square" ? "4px" : "18px",
    "--radius-sm": theme.corners === "square" ? "2px" : "10px",
    fontFamily: theme.font === "serif" ? "Georgia, 'Times New Roman', serif" : "var(--font-sans), system-ui, sans-serif",
  } as CSSProperties;

  return (
    <div style={style} className="@container text-slate-900">
      {/* Header */}
      <nav className="sticky top-0 z-10 border-b border-black/5 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-3 @2xl:px-8">
          <div className="flex items-center gap-3">
            {logoMediaId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaUrl(logoMediaId)} alt={`${siteName} logo`} className="h-10 w-auto max-w-[140px] object-contain" />
            ) : (
              mode === "preview" && (
                <span className="flex h-10 items-center rounded-lg border-2 border-dashed border-slate-300 px-2.5 text-[11px] font-semibold text-slate-400">Your logo</span>
              )
            )}
            <span className="text-lg font-extrabold tracking-tight" style={{ color: "var(--primary)" }}>
              {siteName}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {pages.map((p) => (
              <button
                key={p.slug}
                onClick={() => onNavigate?.(p.slug)}
                className="rounded-full px-3 py-1.5 text-sm font-semibold transition"
                style={p.slug === page.slug ? { background: "var(--primary)", color: "white" } : { color: "#475569" }}
              >
                {p.title}
              </button>
            ))}
            {contactPage && contactPage.slug !== page.slug && (
              <button
                onClick={() => onNavigate?.(contactPage.slug)}
                className="ml-1 hidden px-4 py-2 text-sm font-bold text-white shadow-md transition hover:brightness-110 @2xl:inline-block"
                style={{ background: "var(--accent)", borderRadius: "var(--radius-sm)" }}
              >
                Get in touch
              </button>
            )}
          </div>
        </div>
      </nav>

      {page.sections.map((s) =>
        onSelectSection ? (
          <div
            key={s.id}
            onClick={() => onSelectSection(s.id)}
            className={`relative cursor-pointer transition ${s.id === selectedSectionId ? "z-[1] outline outline-[3px] -outline-offset-[3px] outline-[#7c3aed]" : "hover:outline hover:outline-2 hover:-outline-offset-2 hover:outline-[#c4b5fd]"}`}
          >
            <SectionView section={s} mode={mode} />
          </div>
        ) : (
          <SectionView key={s.id} section={s} mode={mode} />
        ),
      )}

      {/* Footer */}
      <footer className="text-white" style={{ background: "var(--primary)" }}>
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 @2xl:flex-row @2xl:items-center @2xl:justify-between @2xl:px-8">
          <div>
            <p className="text-lg font-extrabold">{siteName}</p>
            <p className="text-sm text-white/60">
              © {new Date().getFullYear()} {siteName}. All rights reserved.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-white/80">
            {pages.map((p) => (
              <button key={p.slug} onClick={() => onNavigate?.(p.slug)} className="hover:text-white">
                {p.title}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}

function SectionView({ section, mode }: { section: Section; mode: RenderMode }) {
  const isPlaceholder = Boolean(section.content.placeholder);
  if (isPlaceholder && mode === "public") return null; // unfinished content never goes live

  const body = renderSection(section);
  if (!isPlaceholder) return body;
  return (
    <div className="relative">
      <span className="absolute right-4 top-4 z-[2] rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-amber-950 shadow">Needs your info · hidden on live site</span>
      <div className="opacity-80">{body}</div>
    </div>
  );
}

/** A small coloured label above section headings. */
function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em]" style={{ color: "var(--accent)" }}>
      <span className="h-0.5 w-6 rounded" style={{ background: "var(--accent)" }} />
      {children}
    </span>
  );
}

const wrap = "mx-auto max-w-6xl px-5 @2xl:px-8";

function renderSection(section: Section): ReactNode {
  switch (section.type) {
    case "hero": {
      const c = section.content;
      return (
        <section className="relative overflow-hidden text-white" style={{ background: "linear-gradient(135deg, var(--primary) 0%, color-mix(in srgb, var(--primary) 70%, var(--accent)) 100%)" }}>
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-40 blur-3xl" style={{ background: "var(--accent)" }} />
          <div className="pointer-events-none absolute -bottom-32 left-10 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
          <div className={`${wrap} relative grid items-center gap-10 py-16 @2xl:grid-cols-[1.15fr_1fr] @2xl:py-24`}>
            <div>
              <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight @2xl:text-6xl">{c.title}</h1>
              {c.text && <p className="mt-5 max-w-xl text-lg text-white/80">{c.text}</p>}
              {c.buttonText && (
                <span className="mt-8 inline-flex items-center gap-2 px-6 py-3.5 text-base font-bold text-white shadow-xl transition hover:-translate-y-0.5" style={{ background: "var(--accent)", borderRadius: "var(--radius-sm)" }}>
                  {c.buttonText} →
                </span>
              )}
            </div>
            <div className="relative">
              <div className="absolute -inset-3 rotate-3 opacity-60" style={{ background: "var(--accent)", borderRadius: "var(--radius)" }} />
              {c.imageId ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(c.imageId)} alt="" className="relative aspect-[4/3] w-full object-cover shadow-2xl" style={{ borderRadius: "var(--radius)" }} />
              ) : (
                <div className="relative flex aspect-[4/3] w-full items-center justify-center bg-white/10 text-sm text-white/60 ring-1 ring-white/20 backdrop-blur" style={{ borderRadius: "var(--radius)" }}>
                  Add a photo
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }
    case "services": {
      const c = section.content;
      return (
        <section className="bg-slate-50 py-16 @2xl:py-24">
          <div className={wrap}>
            <div className="max-w-2xl">
              <Eyebrow>What we offer</Eyebrow>
              <h2 className="text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
              {c.intro && <p className="mt-3 text-lg text-slate-600">{c.intro}</p>}
            </div>
            <div className="mt-10 grid gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
              {(c.items.length ? c.items : [null, null, null]).map((item, i) =>
                item ? (
                  <div key={i} className="group bg-white p-6 shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-xl" style={{ borderRadius: "var(--radius)" }}>
                    <span className="flex h-11 w-11 items-center justify-center text-base font-extrabold text-white" style={{ background: "linear-gradient(135deg, var(--accent), var(--primary))", borderRadius: "var(--radius-sm)" }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-5 text-lg font-bold">{item.title}</h3>
                    {item.description && <p className="mt-2 text-slate-600">{item.description}</p>}
                  </div>
                ) : (
                  <div key={i} className="h-40 border-2 border-dashed border-slate-200 bg-white/60" style={{ borderRadius: "var(--radius)" }} />
                ),
              )}
            </div>
          </div>
        </section>
      );
    }
    case "about": {
      const c = section.content;
      return (
        <section className="py-16 @2xl:py-24">
          <div className={`${wrap} grid gap-10 @3xl:grid-cols-[1.2fr_1fr] @3xl:items-start`}>
            <div>
              <Eyebrow>About</Eyebrow>
              <h2 className="text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
              <p className="mt-4 whitespace-pre-line text-lg leading-relaxed text-slate-600">{c.text}</p>
            </div>
            {c.highlights.length > 0 && (
              <ul className="space-y-3">
                {c.highlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-3 bg-slate-50 p-4 ring-1 ring-black/5" style={{ borderRadius: "var(--radius-sm)" }}>
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: "var(--accent)" }}>
                      ✓
                    </span>
                    <span className="font-semibold">{h}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      );
    }
    case "gallery": {
      const c = section.content;
      const images = c.images.filter((img) => img.imageId);
      return (
        <section className="bg-slate-50 py-16 @2xl:py-24">
          <div className={wrap}>
            <Eyebrow>Gallery</Eyebrow>
            <h2 className="text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
            <div className="mt-10 grid grid-cols-2 gap-4 @3xl:grid-cols-3">
              {images.length === 0
                ? [0, 1, 2].map((i) => <div key={i} className={`bg-slate-200/70 ${i === 0 ? "col-span-2 aspect-[2/1] @3xl:col-span-1 @3xl:row-span-2 @3xl:aspect-auto" : "aspect-square"}`} style={{ borderRadius: "var(--radius)" }} />)
                : images.map((img, i) => (
                    <figure key={`${img.imageId}-${i}`} className={`group relative overflow-hidden ${i === 0 ? "col-span-2 @3xl:col-span-1 @3xl:row-span-2" : ""}`} style={{ borderRadius: "var(--radius)" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mediaUrl(img.imageId)} alt={img.caption} className="h-full min-h-48 w-full object-cover transition duration-500 group-hover:scale-105" />
                      {img.caption && <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-10 text-sm font-semibold text-white">{img.caption}</figcaption>}
                    </figure>
                  ))}
            </div>
          </div>
        </section>
      );
    }
    case "enquiryForm": {
      const c = section.content;
      return (
        <section className="py-16 @2xl:py-24">
          <div className={wrap}>
            <div className="grid overflow-hidden shadow-2xl ring-1 ring-black/5 @3xl:grid-cols-[1fr_1.2fr]" style={{ borderRadius: "var(--radius)" }}>
              <div className="relative overflow-hidden p-8 text-white @2xl:p-10" style={{ background: "linear-gradient(160deg, var(--primary), color-mix(in srgb, var(--primary) 60%, var(--accent)))" }}>
                <div className="absolute -bottom-20 -right-20 h-60 w-60 rounded-full opacity-40 blur-2xl" style={{ background: "var(--accent)" }} />
                <h2 className="relative text-3xl font-extrabold tracking-tight">{c.heading}</h2>
                {c.text && <p className="relative mt-3 text-white/80">{c.text}</p>}
                <p className="relative mt-8 text-sm text-white/60">We usually reply within one working day.</p>
              </div>
              {/* Submitting goes live in Stage 4 (public enquiry endpoint). */}
              <form className="grid gap-4 bg-white p-8 @2xl:p-10" onSubmit={(e) => e.preventDefault()}>
                {c.fields.map((f) => (
                  <label key={f} className="block space-y-1.5">
                    <span className="text-sm font-semibold capitalize text-slate-700">{f}</span>
                    {f === "message" ? (
                      <textarea rows={4} className="w-full border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none" style={{ borderRadius: "var(--radius-sm)" }} disabled />
                    ) : (
                      <input className="w-full border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none" style={{ borderRadius: "var(--radius-sm)" }} disabled />
                    )}
                  </label>
                ))}
                <span className="mt-2 inline-flex w-full items-center justify-center px-6 py-3.5 font-bold text-white shadow-lg" style={{ background: "var(--accent)", borderRadius: "var(--radius-sm)" }}>
                  {c.buttonText}
                </span>
              </form>
            </div>
          </div>
        </section>
      );
    }
  }
}
