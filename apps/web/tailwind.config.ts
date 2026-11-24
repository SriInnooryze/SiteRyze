import containerQueries from "@tailwindcss/container-queries";
import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
      },
      colors: {
        // SiteRyze brand: violet -> fuchsia -> orange
        brand: {
          50: "#f5f3ff",
          100: "#ede9fe",
          200: "#ddd6fe",
          300: "#c4b5fd",
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c3aed",
          700: "#6d28d9",
          800: "#5b21b6",
          900: "#4c1d95",
        },
        ink: "#0f0a1e",
      },
      boxShadow: {
        glow: "0 10px 30px -10px rgb(124 58 237 / 0.45)",
        card: "0 1px 2px rgb(15 10 30 / 0.04), 0 8px 24px -12px rgb(15 10 30 / 0.12)",
      },
      keyframes: {
        "toast-in": { from: { opacity: "0", transform: "translateY(8px) scale(.98)" }, to: { opacity: "1", transform: "none" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "pop-in": { from: { opacity: "0", transform: "scale(.96)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: {
        "toast-in": "toast-in .18s ease-out",
        "fade-in": "fade-in .15s ease-out",
        "pop-in": "pop-in .18s ease-out",
      },
    },
  },
  plugins: [containerQueries],
} satisfies Config;
