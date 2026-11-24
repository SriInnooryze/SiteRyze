import { Sparkles } from "lucide-react";

/** SiteRyze wordmark: gradient tile + name. */
export function Logo({ size = "md", light = false }: { size?: "md" | "lg"; light?: boolean }) {
  const tile = size === "lg" ? "h-10 w-10 rounded-xl" : "h-8 w-8 rounded-lg";
  const text = size === "lg" ? "text-2xl" : "text-lg";
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`brand-gradient flex items-center justify-center text-white shadow-glow ${tile}`}>
        <Sparkles className={size === "lg" ? "h-5 w-5" : "h-4 w-4"} />
      </span>
      <span className={`font-display font-extrabold tracking-tight ${text} ${light ? "text-white" : "text-ink"}`}>
        Site<span className={light ? "text-white/80" : "brand-text"}>Ryze</span>
      </span>
    </span>
  );
}
