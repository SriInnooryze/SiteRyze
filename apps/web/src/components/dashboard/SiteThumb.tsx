/** A tiny "browser window" drawn in a site's own colours, used on cards and layout choices. */
export function SiteThumb({ theme, title }: { theme?: { primary?: string; accent?: string; corners?: string } | null; title?: string }) {
  const primary = theme?.primary ?? "#1f2937";
  const accent = theme?.accent ?? "#8b5cf6";
  const r = theme?.corners === "square" ? "2px" : "6px";
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-hidden>
      <div className="flex items-center gap-1 border-b border-slate-100 bg-slate-50 px-2 py-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-300" />
        <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
      </div>
      <div className="flex items-center justify-between px-3 py-2" style={{ background: primary }}>
        <span className="h-1.5 w-10 rounded bg-white/80" />
        <span className="flex gap-1">
          <span className="h-1 w-4 rounded bg-white/50" />
          <span className="h-1 w-4 rounded bg-white/50" />
          <span className="h-1 w-4 rounded bg-white/50" />
        </span>
      </div>
      <div className="grid grid-cols-[1.4fr_1fr] gap-3 p-3" style={{ background: `linear-gradient(135deg, ${primary}14, ${accent}1f)` }}>
        <div className="space-y-1.5">
          {title ? <p className="line-clamp-2 font-display text-[11px] font-extrabold leading-tight text-ink">{title}</p> : <span className="block h-2 w-full rounded bg-ink/70" />}
          <span className="block h-1 w-4/5 rounded bg-slate-300" />
          <span className="block h-1 w-3/5 rounded bg-slate-300" />
          <span className="mt-1 block h-3 w-12" style={{ background: accent, borderRadius: r }} />
        </div>
        <div className="h-full min-h-[44px]" style={{ background: `linear-gradient(135deg, ${accent}, ${primary})`, borderRadius: r, opacity: 0.85 }} />
      </div>
      <div className="grid grid-cols-3 gap-1.5 px-3 pb-3 pt-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-5 border border-slate-100 bg-white" style={{ borderRadius: r }} />
        ))}
      </div>
    </div>
  );
}
