import type { Config } from "tailwindcss";

/**
 * "Solar Daylight" — FPEL light theme.
 * Warm sunlight ambers on a bright sky-white canvas.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        solar: {
          50: "#fffbeb",
          100: "#fef3c7",
          200: "#fde68a",
          300: "#fcd34d",
          400: "#fbbf24",
          500: "#f59e0b",
          600: "#d97706",
          700: "#b45309",
          800: "#92400e",
          900: "#78350f",
        },
        daylight: {
          50: "#f0f9ff",
          100: "#e0f2fe",
          200: "#bae6fd",
          300: "#7dd3fc",
          400: "#38bdf8",
          500: "#0ea5e9",
          600: "#0284c7",
          700: "#0369a1",
          800: "#075985",
          900: "#0c4a6e",
        },
        canvas: "#fafaf7",
        ink: "#1c1917",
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
          "linear-gradient(135deg, #fffbeb 0%, #fef3c7 35%, #e0f2fe 100%)",
        "sun-radial":
          "radial-gradient(ellipse at top right, rgba(251,191,36,0.35), transparent 60%)",
      },
    },
  },
  plugins: [],
};

export default config;
