import type { Config } from "tailwindcss";

/** Build a 50–900 scale where each step reads an "R G B" CSS variable. */
function varScale(prefix: string): Record<number, string> {
  const steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
  return Object.fromEntries(
    steps.map((s) => [s, `rgb(var(--${prefix}-${s}) / <alpha-value>)`])
  );
}

/**
 * Themeable palette — every token points at a CSS variable set by
 * src/lib/theme.ts (Light/Dark × Solar Daylight + 8 BBL team themes).
 * Defaults in globals.css reproduce the original "Solar Daylight" look.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        solar: varScale("solar"),
        daylight: varScale("daylight"),
        stone: varScale("stone"),
        white: "rgb(var(--surface) / <alpha-value>)",
        canvas: "rgb(var(--canvas) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        sun: "0 8px 30px -6px rgba(245, 158, 11, 0.25)",
        card: "0 1px 3px rgba(28, 25, 23, 0.06), 0 8px 24px -12px rgba(28, 25, 23, 0.12)",
      },
      backgroundImage: {
        "solar-gradient":
          "linear-gradient(135deg, rgb(var(--grad-a)) 0%, rgb(var(--grad-b)) 35%, rgb(var(--grad-c)) 100%)",
        "sun-radial":
          "radial-gradient(ellipse at top right, rgb(var(--solar-400) / 0.35), transparent 60%)",
      },
    },
  },
  plugins: [],
};

export default config;
