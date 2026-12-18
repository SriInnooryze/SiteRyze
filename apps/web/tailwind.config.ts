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
        // The "Ryze" teal shared with LeadRyze, so the InnooRyze products look like one family.
        brand: {
          50: "#e5f9fb",
          100: "#ccf3f7",
          200: "#99e7ef",
          300: "#5dd5e2",
          400: "#2cbfd0",
          500: "#00a9be",
          600: "#009eb5",
          700: "#007886", // a touch deeper than LeadRyze's #00808f so text and buttons stay readable (WCAG AA)
          800: "#00636e",
          900: "#004850",
        },
        ink: "#1e1e1e",
        canvas: "#f7fafa",
        // LeadRyze's deep teal, for dark panels.
        deep: "#073642",
      },
      boxShadow: {
        glow: "0 10px 24px -8px rgb(0 158 181 / 0.35)",
        card: "0 1px 2px rgb(15 23 42 / 0.04), 0 8px 24px -14px rgb(15 23 42 / 0.12)",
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
