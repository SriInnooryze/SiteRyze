/** A tiny "browser window" drawn in a site's own colours, used on cards and layout choices. */
export function SiteThumb({ theme, title }: { theme?: { primary?: string; accent?: string; corners?: string; hero?: string } | null; title?: string }) {
  const primary = theme?.primary ?? "#1f2937";
  const accent = theme?.accent ?? "#009eb5";
  const r = theme?.corners === "square" ? "2px" : "6px";
  const hero = theme?.hero === "split" || theme?.hero === "band" ? theme.hero : "photo";
  const heading = (light: boolean) =>
    title ? (
      <p className={`line-clamp-2 font-display text-[11px] font-extrabold leading-tight ${light ? "text-white" : ""}`} style={light ? undefined : { color: primary }}>
        {title}
      </p>
    ) : (
      <span className="block h-2 w-full rounded" style={{ background: light ? "rgb(255 255 255 / .85)" : primary }} />
    );
  const lines = (light: boolean) => (
    <>
      <span className={`block h-1 w-4/5 rounded ${light ? "bg-white/50" : "bg-slate-300"}`} />
      <span className={`block h-1 w-3/5 rounded ${light ? "bg-white/50" : "bg-slate-300"}`} />
    </>
  );
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-hidden>
      <div className="flex items-center gap-1 border-b border-slate-100 bg-slate-50 px-2 py-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
        <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
        <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
      </div>
      <div className="flex items-center justify-between border-b border-slate-100 bg-white px-3 py-2">
        <span className="h-1.5 w-10 rounded" style={{ background: primary }} />
        <span className="flex items-center gap-1">
          <span className="h-1 w-4 rounded bg-slate-300" />
          <span className="h-1 w-4 rounded bg-slate-300" />
          <span className="ml-0.5 h-2 w-6" style={{ background: accent, borderRadius: r }} />
        </span>
      </div>
      {/* The banner, drawn in the site's banner style. */}
      {hero === "split" && (
        <div className="grid grid-cols-[1.4fr_1fr] gap-3 p-3" style={{ background: `${primary}0d` }}>
          <div className="space-y-1.5">
            {heading(false)}
            {lines(false)}
            <span className="mt-1 block h-3 w-12" style={{ background: accent, borderRadius: r }} />
          </div>
          <div className="h-full min-h-[44px] bg-slate-200" style={{ borderRadius: r }} />
        </div>
      )}
      {hero === "photo" && (
        <div className="relative space-y-1.5 overflow-hidden p-3" style={{ background: primary }}>
          <div className="absolute inset-y-0 right-0 w-1/2 bg-white/10" />
          <div className="relative w-3/5 space-y-1.5">
            {heading(true)}
            {lines(true)}
            <span className="mt-1 block h-3 w-12" style={{ background: accent, borderRadius: r }} />
          </div>
        </div>
      )}
      {hero === "band" && (
        <div>
          <div className="flex flex-col items-center space-y-1.5 px-3 pb-5 pt-3 text-center" style={{ background: primary }}>
            <div className="w-4/5">{heading(true)}</div>
            <span className="block h-1 w-3/5 rounded bg-white/50" />
            <span className="block h-3 w-12" style={{ background: accent, borderRadius: r }} />
          </div>
          <div className="mx-6 -mt-2.5 h-4 bg-slate-200" style={{ borderRadius: r }} />
        </div>
      )}
      <div className="grid grid-cols-3 gap-1.5 px-3 pb-3 pt-2">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-5 border border-slate-100 border-t-2 bg-white" style={{ borderRadius: r, borderTopColor: accent }} />
        ))}
      </div>
    </div>
  );
}
