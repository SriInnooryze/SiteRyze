import { showsOnLiveSite, type LogoStyle, type Page, type Section } from "@siteryze/shared";
import type { CSSProperties, ReactNode } from "react";
import { readableOnWhite } from "@/lib/contrast";
import { mediaUrl } from "@/lib/media";
import { EnquiryForm } from "./EnquiryForm";
import { SiteLogo } from "./SiteLogo";

export type RenderMode = "preview" | "public";

interface Props {
  siteName: string;
  logoMediaId?: string | null;
  /** Shape, size and fit chosen on the Brand & logo page. */
  logoStyle?: LogoStyle;
  theme: Record<string, string>;
  pages: Page[];
  currentSlug: string;
  onNavigate?: (slug: string) => void;
  mode: RenderMode;
  /** Editor only: highlight a section and let the owner click to select it. */
  selectedSectionId?: string | null;
  onSelectSection?: (id: string) => void;
  /** Live site: real links between pages (server-rendered, no JavaScript needed). */
  linkFor?: (slug: string) => string;
  /** Live site: lets the enquiry form submit to this site. */
  subdomain?: string;
}

/**
 * Draws a site from section JSON. The same component serves the editor, the private
 * preview and (Stage 4) the public site. React escapes all text, and only these known
 * section types can render, so stored content can never inject HTML or scripts.
 *
 * Layout uses container queries (@container / @2xl:), not screen width, so the editor's
 * phone frame shows the real mobile layout even on a laptop screen.
 */
export function SiteRenderer({ siteName, logoMediaId, logoStyle, theme, pages, currentSlug, onNavigate, mode, selectedSectionId, onSelectSection, linkFor, subdomain }: Props) {
  /** A link on the live site, a button in the editor. */
  const Nav = ({ slug, className, style, children }: { slug: string; className: string; style?: CSSProperties; children: ReactNode }) =>
    linkFor ? (
      <a href={linkFor(slug)} className={className} style={style}>
        {children}
      </a>
    ) : (
      <button type="button" onClick={() => onNavigate?.(slug)} className={className} style={style}>
        {children}
      </button>
    );

  const page = pages.find((p) => p.slug === currentSlug) ?? pages[0];
  const contactPage = pages.find((p) => p.sections.some((s) => s.type === "enquiryForm") && p.slug !== "/") ?? pages.find((p) => p.slug === "/contact");
  // Sites made before banner styles existed keep a dark photo banner, the closest to their old look.
  const heroStyle: HeroStyle = theme.hero === "split" || theme.hero === "band" ? theme.hero : "photo";
  const style = {
    // Owners can pick light brand colours; text on or in them uses a shade that stays readable,
    // with a margin so it also passes on the light grey section backgrounds.
    "--primary": readableOnWhite(theme.primary ?? "#111827", 4.8),
    "--accent": theme.accent ?? "#8b5cf6",
    "--accent-ink": readableOnWhite(theme.accent ?? "#8b5cf6", 4.8),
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
              <SiteLogo mediaId={logoMediaId} style={logoStyle} alt={`${siteName} logo`} />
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
              <Nav
                key={p.slug}
                slug={p.slug}
                className="border-b-2 px-3 py-1.5 text-sm font-semibold transition hover:text-slate-900"
                style={p.slug === page.slug ? { color: "var(--primary)", borderColor: "var(--accent)" } : { color: "#475569", borderColor: "transparent" }}
              >
                {p.title}
              </Nav>
            ))}
            {contactPage && contactPage.slug !== page.slug && (
              <Nav
                slug={contactPage.slug}
                className="ml-2 hidden px-4 py-2 text-sm font-bold text-white transition hover:brightness-110 @2xl:inline-block"
                style={{ background: "var(--accent-ink)", borderRadius: "var(--radius-sm)" }}
              >
                Get in touch
              </Nav>
            )}
          </div>
        </div>
      </nav>

      <main>
      {page.sections.map((s) =>
        onSelectSection ? (
          <div
            key={s.id}
            onClick={() => onSelectSection(s.id)}
            className={`relative cursor-pointer transition ${s.id === selectedSectionId ? "z-[1] outline outline-[3px] -outline-offset-[3px] outline-[#009eb5]" : "hover:outline hover:outline-2 hover:-outline-offset-2 hover:outline-[#5dd5e2]"}`}
          >
            <SectionView section={s} mode={mode} subdomain={subdomain} Nav={Nav} hero={heroStyle} />
          </div>
        ) : (
          <SectionView key={s.id} section={s} mode={mode} subdomain={subdomain} Nav={Nav} hero={heroStyle} />
        ),
      )}
      </main>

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
              <Nav key={p.slug} slug={p.slug} className="hover:text-white">
                {p.title}
              </Nav>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}

type NavComponent = (props: { slug: string; className: string; style?: CSSProperties; children: ReactNode }) => ReactNode;

type HeroStyle = "split" | "photo" | "band";

function SectionView({ section, mode, subdomain, Nav, hero }: { section: Section; mode: RenderMode; subdomain?: string; Nav: NavComponent; hero: HeroStyle }) {
  const isPlaceholder = Boolean(section.content.placeholder);
  // Unfinished content and empty quote/price/FAQ lists never go live (the same rule "Review and publish" uses).
  if (mode === "public" && !showsOnLiveSite(section)) return null;

  const body = renderSection(section, subdomain, Nav, hero, mode);
  if (!isPlaceholder) return body;
  return (
    <div className="relative">
      <span className="absolute right-4 top-4 z-[2] rounded-full bg-amber-400 px-3 py-1 text-[11px] font-bold text-amber-950 shadow">Needs your info · hidden on live site</span>
      <div className="opacity-80">{body}</div>
    </div>
  );
}

/** A small label above section headings. */
function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="mb-3 block text-xs font-bold uppercase tracking-[0.14em]" style={{ color: "var(--accent-ink)" }}>
      {children}
    </span>
  );
}

/** The banner's photo, or (in the editor only) a box saying where it goes. */
function HeroImage({ imageId, alt, mode, tone }: { imageId?: string | null; alt: string; mode: RenderMode; tone: "light" | "dark" }) {
  if (imageId) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={mediaUrl(imageId)} alt={alt} className="aspect-[4/3] w-full object-cover" style={{ borderRadius: "var(--radius)" }} />;
  }
  if (mode !== "preview") return null;
  return (
    <div
      className={`flex aspect-[4/3] w-full items-center justify-center border-2 border-dashed text-sm ${tone === "dark" ? "border-white/30 text-white/60" : "border-slate-300 text-slate-400"}`}
      style={{ borderRadius: "var(--radius)" }}
    >
      Add a photo
    </div>
  );
}

function HeroButton({ text, light }: { text: string; light?: boolean }) {
  return (
    <span
      className="mt-8 inline-flex items-center gap-2 px-6 py-3.5 text-base font-bold transition hover:brightness-110"
      style={light ? { background: "white", color: "var(--primary)", borderRadius: "var(--radius-sm)" } : { background: "var(--accent-ink)", color: "white", borderRadius: "var(--radius-sm)" }}
    >
      {text} <span aria-hidden>→</span>
    </span>
  );
}

const wrap = "mx-auto max-w-6xl px-5 @2xl:px-8";

function renderSection(section: Section, subdomain: string | undefined, Nav: NavComponent, hero: HeroStyle, mode: RenderMode): ReactNode {
  switch (section.type) {
    case "hero": {
      const c = section.content;
      if (hero === "split") {
        // Light and open: text in the brand colour, photo beside it.
        const hasImage = Boolean(c.imageId) || mode === "preview";
        return (
          <section className="border-b border-black/5" style={{ background: "color-mix(in srgb, var(--primary) 5%, white)" }}>
            <div className={`${wrap} grid items-center gap-10 py-16 @2xl:py-24 ${hasImage ? "@2xl:grid-cols-[1.1fr_1fr]" : ""}`}>
              <div className={hasImage ? "" : "max-w-3xl"}>
                <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight @2xl:text-6xl" style={{ color: "var(--primary)" }}>
                  {c.title}
                </h1>
                {c.text && <p className="mt-5 max-w-xl text-lg text-slate-600">{c.text}</p>}
                {c.buttonText && <HeroButton text={c.buttonText} />}
              </div>
              {hasImage && <HeroImage imageId={c.imageId} alt={c.title} mode={mode} tone="light" />}
            </div>
          </section>
        );
      }
      if (hero === "band") {
        // A solid colour band with the message centred; the photo overlaps its lower edge.
        const showImage = Boolean(c.imageId) || mode === "preview";
        return (
          <section>
            <div className="text-white" style={{ background: "var(--primary)" }}>
              <div className={`${wrap} pt-16 text-center @2xl:pt-24 ${showImage ? "pb-28 @2xl:pb-40" : "pb-16 @2xl:pb-24"}`}>
                <h1 className="mx-auto max-w-4xl text-4xl font-extrabold leading-[1.05] tracking-tight @2xl:text-6xl">{c.title}</h1>
                {c.text && <p className="mx-auto mt-5 max-w-2xl text-lg text-white/80">{c.text}</p>}
                {c.buttonText && <HeroButton text={c.buttonText} />}
              </div>
            </div>
            {showImage && (
              <div className={`${wrap} relative -mt-20 @2xl:-mt-28`}>
                <div className="mx-auto max-w-4xl bg-white [&>*]:aspect-[21/9]" style={{ borderRadius: "var(--radius)" }}>
                  <HeroImage imageId={c.imageId} alt={c.title} mode={mode} tone="light" />
                </div>
              </div>
            )}
          </section>
        );
      }
      // "photo": the photo fills the banner, darkened on the text side so the words stay readable.
      return (
        <section className="relative overflow-hidden text-white" style={{ background: "var(--primary)" }}>
          {c.imageId && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={mediaUrl(c.imageId)} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, color-mix(in srgb, var(--primary) 92%, transparent) 0%, color-mix(in srgb, var(--primary) 70%, transparent) 55%, color-mix(in srgb, var(--primary) 25%, transparent) 100%)" }} />
            </>
          )}
          <div className={`${wrap} relative py-20 @2xl:py-32`}>
            <div className="max-w-2xl">
              <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight @2xl:text-6xl">{c.title}</h1>
              {c.text && <p className="mt-5 max-w-xl text-lg text-white/85">{c.text}</p>}
              {c.buttonText && <HeroButton text={c.buttonText} />}
              {!c.imageId && mode === "preview" && <p className="mt-8 text-sm text-white/60">Add a banner photo: it fills this whole area.</p>}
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
                  <div key={i} className="border-t-[3px] bg-white p-6 ring-1 ring-black/5 transition hover:ring-black/10" style={{ borderRadius: "var(--radius-sm)", borderTopColor: "var(--accent)" }}>
                    <span className="text-sm font-bold tabular-nums text-slate-500">{String(i + 1).padStart(2, "0")}</span>
                    <h3 className="mt-2 text-lg font-bold" style={{ color: "var(--primary)" }}>{item.title}</h3>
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
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: "var(--accent-ink)" }}>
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
                      <img src={mediaUrl(img.imageId)} alt={img.caption} loading="lazy" decoding="async" className="h-full min-h-48 w-full object-cover transition duration-500 group-hover:scale-105" />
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
            <div className="grid overflow-hidden ring-1 ring-black/10 @3xl:grid-cols-[1fr_1.2fr]" style={{ borderRadius: "var(--radius)" }}>
              <div className="relative overflow-hidden p-8 text-white @2xl:p-10" style={{ background: "var(--primary)" }}>
                <h2 className="relative text-3xl font-extrabold tracking-tight">{c.heading}</h2>
                {c.text && <p className="relative mt-3 text-white/80">{c.text}</p>}
                <p className="relative mt-8 text-sm text-white/60">We usually reply within one working day.</p>
              </div>
              <EnquiryForm formId={section.id} fields={c.fields} buttonText={c.buttonText} subdomain={subdomain} />
            </div>
          </div>
        </section>
      );
    }
    case "stats": {
      const c = section.content;
      const items = c.items.length ? c.items : [0, 1, 2].map(() => ({ value: "—", label: "Add a number" }));
      return (
        <section className="py-14 text-white" style={{ background: "var(--primary)" }}>
          <div className={wrap}>
            {c.heading && <h2 className="mb-8 text-center text-2xl font-extrabold tracking-tight @2xl:text-3xl">{c.heading}</h2>}
            <div className="grid grid-cols-2 gap-6 @3xl:grid-cols-4">
              {items.map((item, i) => (
                <div key={i} className="text-center">
                  <p className="text-4xl font-extrabold tracking-tight @2xl:text-5xl" style={{ color: "var(--accent)" }}>
                    {item.value}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white/75">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    }
    case "testimonials": {
      const c = section.content;
      return (
        <section className="py-16 @2xl:py-24">
          <div className={wrap}>
            <Eyebrow>Testimonials</Eyebrow>
            <h2 className="text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
            <div className="mt-10 grid gap-5 @2xl:grid-cols-2 @4xl:grid-cols-3">
              {c.items.length === 0
                ? [0, 1, 2].map((i) => <div key={i} className="h-44 border-2 border-dashed border-slate-200" style={{ borderRadius: "var(--radius)" }} />)
                : c.items.map((t, i) => (
                    <figure key={i} className="relative flex flex-col bg-slate-50 p-6 ring-1 ring-black/5" style={{ borderRadius: "var(--radius)" }}>
                      <span aria-hidden className="absolute right-5 top-2 font-serif text-6xl leading-none opacity-20" style={{ color: "var(--accent)" }}>
                        &ldquo;
                      </span>
                      <blockquote className="flex-1 text-lg leading-relaxed text-slate-700">&ldquo;{t.quote}&rdquo;</blockquote>
                      <figcaption className="mt-5 flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: "var(--accent-ink)" }}>
                          {t.name.slice(0, 1).toUpperCase()}
                        </span>
                        <span>
                          <span className="block font-bold">{t.name}</span>
                          {t.role && <span className="block text-sm text-slate-500">{t.role}</span>}
                        </span>
                      </figcaption>
                    </figure>
                  ))}
            </div>
          </div>
        </section>
      );
    }
    case "pricing": {
      const c = section.content;
      const cols = c.plans.length >= 3 ? "@3xl:grid-cols-3" : "@2xl:grid-cols-2";
      return (
        <section className="bg-slate-50 py-16 @2xl:py-24">
          <div className={wrap}>
            <div className="mx-auto max-w-2xl text-center">
              <Eyebrow>Pricing</Eyebrow>
              <h2 className="text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
              {c.intro && <p className="mt-3 text-lg text-slate-600">{c.intro}</p>}
            </div>
            <div className={`mt-12 grid gap-6 ${cols} ${c.plans.length === 4 ? "@5xl:grid-cols-4" : ""}`}>
              {c.plans.length === 0
                ? [0, 1, 2].map((i) => <div key={i} className="h-72 border-2 border-dashed border-slate-200 bg-white/60" style={{ borderRadius: "var(--radius)" }} />)
                : c.plans.map((plan, i) => (
                    <div
                      key={i}
                      className={`relative flex flex-col bg-white p-7 ${plan.highlighted ? "" : "ring-1 ring-black/5"}`}
                      style={{ borderRadius: "var(--radius)", ...(plan.highlighted ? { outline: "2px solid var(--accent)" } : {}) }}
                    >
                      {plan.highlighted && (
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-bold text-white" style={{ background: "var(--accent-ink)" }}>
                          Most popular
                        </span>
                      )}
                      <h3 className="text-lg font-bold">{plan.name}</h3>
                      {plan.price && (
                        <p className="mt-3">
                          <span className="text-4xl font-extrabold tracking-tight">{plan.price}</span>
                          {plan.period && <span className="ml-1 text-slate-500">{plan.period}</span>}
                        </p>
                      )}
                      <ul className="mt-6 flex-1 space-y-2">
                        {plan.features
                          .filter((f) => f.trim())
                          .map((f, j) => (
                            <li key={j} className="flex items-start gap-2 text-slate-700">
                              <span className="font-bold" style={{ color: "var(--accent-ink)" }}>
                                ✓
                              </span>
                              {f}
                            </li>
                          ))}
                      </ul>
                      {plan.buttonText && (
                        <span
                          className="mt-7 inline-flex w-full items-center justify-center px-5 py-3 font-bold"
                          style={
                            plan.highlighted
                              ? { background: "var(--accent-ink)", color: "white", borderRadius: "var(--radius-sm)" }
                              : { border: "2px solid var(--primary)", color: "var(--primary)", borderRadius: "var(--radius-sm)" }
                          }
                        >
                          {plan.buttonText}
                        </span>
                      )}
                    </div>
                  ))}
            </div>
          </div>
        </section>
      );
    }
    case "faq": {
      const c = section.content;
      return (
        <section className="py-16 @2xl:py-24">
          <div className={`${wrap} grid gap-10 @3xl:grid-cols-[1fr_1.6fr]`}>
            <div>
              <Eyebrow>FAQ</Eyebrow>
              <h2 className="text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
              {c.intro && <p className="mt-3 text-lg text-slate-600">{c.intro}</p>}
            </div>
            <div className="space-y-3">
              {c.items.length === 0
                ? [0, 1, 2].map((i) => <div key={i} className="h-14 border-2 border-dashed border-slate-200" style={{ borderRadius: "var(--radius-sm)" }} />)
                : c.items.map((q, i) => (
                    // <details> opens and closes without JavaScript, so it works on the server-rendered site.
                    <details key={i} className="group bg-slate-50 ring-1 ring-black/5 open:bg-white open:shadow-lg" style={{ borderRadius: "var(--radius-sm)" }}>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-bold [&::-webkit-details-marker]:hidden">
                        {q.question}
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-lg leading-none text-white transition group-open:rotate-45" style={{ background: "var(--accent-ink)" }}>
                          +
                        </span>
                      </summary>
                      {q.answer && <p className="whitespace-pre-line px-5 pb-5 text-slate-600">{q.answer}</p>}
                    </details>
                  ))}
            </div>
          </div>
        </section>
      );
    }
    case "cta": {
      const c = section.content;
      return (
        <section className="py-12 @2xl:py-16">
          <div className={wrap}>
            <div
              className="relative overflow-hidden p-10 text-center text-white @2xl:p-14"
              style={{ borderRadius: "var(--radius)", background: "var(--primary)" }}
            >
              <h2 className="relative text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
              {c.text && <p className="relative mx-auto mt-3 max-w-xl text-lg text-white/80">{c.text}</p>}
              <Nav
                slug={c.buttonPage}
                className="relative mt-8 inline-flex items-center gap-2 bg-white px-7 py-3.5 font-bold transition hover:brightness-95"
                style={{ color: "var(--primary)", borderRadius: "var(--radius-sm)" }}
              >
                {c.buttonText} →
              </Nav>
            </div>
          </div>
        </section>
      );
    }
    case "team": {
      const c = section.content;
      return (
        <section className="py-16 @2xl:py-24">
          <div className={wrap}>
            <div className="max-w-2xl">
              <Eyebrow>Team</Eyebrow>
              <h2 className="text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
              {c.intro && <p className="mt-3 text-lg text-slate-600">{c.intro}</p>}
            </div>
            <div className="mt-10 grid grid-cols-2 gap-5 @3xl:grid-cols-3 @5xl:grid-cols-4">
              {c.people.length === 0
                ? [0, 1, 2].map((i) => <div key={i} className="aspect-[3/4] border-2 border-dashed border-slate-200" style={{ borderRadius: "var(--radius)" }} />)
                : c.people.map((p, i) => (
                    <figure key={i} className="overflow-hidden bg-slate-50 ring-1 ring-black/5" style={{ borderRadius: "var(--radius)" }}>
                      {p.imageId ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={mediaUrl(p.imageId)} alt={p.name} loading="lazy" decoding="async" className="aspect-square w-full object-cover" />
                      ) : (
                        <div className="flex aspect-square w-full items-center justify-center text-4xl font-extrabold text-white" style={{ background: "var(--accent-ink)" }}>
                          {p.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <figcaption className="p-4">
                        <span className="block font-bold">{p.name}</span>
                        {p.role && <span className="block text-sm font-semibold" style={{ color: "var(--accent-ink)" }}>{p.role}</span>}
                        {p.bio && <span className="mt-2 block text-sm text-slate-600">{p.bio}</span>}
                      </figcaption>
                    </figure>
                  ))}
            </div>
          </div>
        </section>
      );
    }
    case "steps": {
      const c = section.content;
      return (
        <section className="bg-slate-50 py-16 @2xl:py-24">
          <div className={wrap}>
            <div className="max-w-2xl">
              <Eyebrow>How it works</Eyebrow>
              <h2 className="text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
              {c.intro && <p className="mt-3 text-lg text-slate-600">{c.intro}</p>}
            </div>
            <ol className="mt-10 grid gap-5 @2xl:grid-cols-2 @4xl:grid-cols-4">
              {(c.items.length ? c.items : [null, null, null, null]).map((step, i) =>
                step ? (
                  <li key={i} className="relative bg-white p-6 shadow-sm ring-1 ring-black/5" style={{ borderRadius: "var(--radius)" }}>
                    <span className="flex h-10 w-10 items-center justify-center rounded-full text-base font-extrabold text-white" style={{ background: "var(--accent-ink)" }}>
                      {i + 1}
                    </span>
                    <h3 className="mt-4 text-lg font-bold">{step.title}</h3>
                    {step.description && <p className="mt-2 text-slate-600">{step.description}</p>}
                  </li>
                ) : (
                  <li key={i} className="h-36 border-2 border-dashed border-slate-200 bg-white/60" style={{ borderRadius: "var(--radius)" }} />
                ),
              )}
            </ol>
          </div>
        </section>
      );
    }
    case "location": {
      const c = section.content;
      const mapLink = c.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}` : null;
      const telHref = `tel:${c.phone.replace(/[^\d+]/g, "")}`;
      return (
        <section className="bg-slate-50 py-16 @2xl:py-24">
          <div className={`${wrap} grid gap-8 @3xl:grid-cols-2`}>
            <div>
              <Eyebrow>Find us</Eyebrow>
              <h2 className="text-3xl font-extrabold tracking-tight @2xl:text-4xl">{c.heading}</h2>
              <dl className="mt-6 space-y-5">
                {c.address && (
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Address</dt>
                    <dd className="mt-1 whitespace-pre-line text-lg">{c.address}</dd>
                    {mapLink && (
                      <a href={mapLink} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-bold underline" style={{ color: "var(--accent-ink)" }}>
                        Open in Google Maps ↗
                      </a>
                    )}
                  </div>
                )}
                {c.phone && (
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Phone</dt>
                    <dd className="mt-1 text-lg">
                      <a href={telHref} className="hover:underline">
                        {c.phone}
                      </a>
                    </dd>
                  </div>
                )}
                {c.email && (
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Email</dt>
                    <dd className="mt-1 text-lg">
                      <a href={`mailto:${c.email}`} className="hover:underline">
                        {c.email}
                      </a>
                    </dd>
                  </div>
                )}
                {!c.address && !c.phone && !c.email && <p className="text-slate-400">Add your address, phone and email.</p>}
              </dl>
            </div>
            <div className="bg-white p-7 shadow-sm ring-1 ring-black/5" style={{ borderRadius: "var(--radius)" }}>
              <h3 className="text-lg font-bold">Opening hours</h3>
              {c.hours.length ? (
                <table className="mt-4 w-full text-left">
                  <tbody className="divide-y divide-slate-100">
                    {c.hours.map((h, i) => (
                      <tr key={i}>
                        <th scope="row" className="py-2.5 pr-4 font-semibold">
                          {h.days}
                        </th>
                        <td className="py-2.5 text-right text-slate-600">{h.time || "Closed"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="mt-4 text-slate-400">Add your opening hours.</p>
              )}
            </div>
          </div>
        </section>
      );
    }
  }
}
