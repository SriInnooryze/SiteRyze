/** SiteRyze wordmark in the LeadRyze family style: teal mark, "Site" dark, "Ryze" teal, optional tagline. */
export function Logo({ size = "md", light = false, tagline = false, iconOnly = false }: { size?: "md" | "lg"; light?: boolean; tagline?: boolean; iconOnly?: boolean }) {
  const tile = size === "lg" ? "h-11 w-11 rounded-2xl" : "h-8 w-8 rounded-xl";
  const text = size === "lg" ? "text-[1.7rem]" : "text-lg";
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-white to-[#e3f3f7] shadow-[0_6px_16px_-6px_rgb(7_54_66/0.35)] ring-1 ring-black/5 ${tile}`} aria-hidden>
        <Mark className={size === "lg" ? "h-8 w-8" : "h-6 w-6"} />
      </span>
      {!iconOnly && (
      <span className="flex flex-col leading-none">
        <span className={`font-display font-extrabold tracking-tight ${text} ${light ? "text-white" : "text-ink"}`}>
          Site<span className={light ? "text-brand-200" : "text-brand-600"}>Ryze</span>
        </span>
        {tagline && (
          <span className={`mt-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] ${light ? "text-white/70" : "text-slate-500"}`}>Websites that work for you</span>
        )}
      </span>
      )}
    </span>
  );
}

/** The LeadRyze ribbon "O": a teal ring with a bright cyan ring folded over its right side. */
function Mark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className}>
      <rect x="5.5" y="5.5" width="14" height="21" rx="7" stroke="#2bb3c6" strokeWidth="6" />
      <rect x="12.5" y="5.5" width="14" height="21" rx="7" stroke="#4ef2ff" strokeWidth="6" />
    </svg>
  );
}
