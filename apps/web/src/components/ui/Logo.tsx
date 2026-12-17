/** SiteRyze wordmark in the LeadRyze family style: teal mark, "Site" dark, "Ryze" teal, optional tagline. */
export function Logo({ size = "md", light = false, tagline = false, iconOnly = false }: { size?: "md" | "lg"; light?: boolean; tagline?: boolean; iconOnly?: boolean }) {
  const tile = size === "lg" ? "h-11 w-11 rounded-2xl" : "h-8 w-8 rounded-xl";
  const text = size === "lg" ? "text-[1.7rem]" : "text-lg";
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className={`brand-gradient flex shrink-0 items-center justify-center text-white ${tile}`} aria-hidden>
        <Mark className={size === "lg" ? "h-6 w-6" : "h-[1.1rem] w-[1.1rem]"} />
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

/** A page with a rising arc: a website that lifts the business. */
function Mark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <rect x="3.5" y="4" width="17" height="16" rx="3.5" stroke="currentColor" strokeWidth="2" />
      <path d="M3.5 8.5h17" stroke="currentColor" strokeWidth="2" />
      <path d="M7 16.5c2.2-3.4 6-4.6 10-4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
