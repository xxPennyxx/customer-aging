"use client";

/**
 * Theme engine — Light/Dark mode × 9 palettes: the default FPEL
 * "Solar Daylight" plus one for each of the 8 Big Bash League teams
 * (same seed colours as the keka_integration dashboard).
 *
 * Every Tailwind colour token in tailwind.config.ts points at a CSS
 * variable holding an "R G B" triplet; this module derives the full
 * variable set from a theme's accent/secondary seeds and applies it to
 * <html>. The selection (and the computed variables, so the very first
 * paint is already themed) persists in localStorage.
 */

export type ThemeMode = "light" | "dark";

export interface ThemeDef {
  accent: string;
  secondary: string;
  tertiary: string;
  blurb: string;
}

export const DEFAULT_THEME = "Solar Daylight";

export const THEMES: Record<string, ThemeDef> = {
  "Solar Daylight": {
    accent: "#f59e0b",
    secondary: "#0ea5e9",
    tertiary: "#fbbf24",
    blurb: "FPEL default — warm sunlight amber & sky",
  },
  "Striker Blue": {
    accent: "#0072CE",
    secondary: "#3F9BFF",
    tertiary: "#00C2FF",
    blurb: "Adelaide Strikers — electric blue & azure",
  },
  "Heat Teal": {
    accent: "#00B2A9",
    secondary: "#5FFBF1",
    tertiary: "#3FE0C5",
    blurb: "Brisbane Heat — turquoise & aqua",
  },
  "Hurricane Purple": {
    accent: "#7B2D8E",
    secondary: "#9333EA",
    tertiary: "#B461C9",
    blurb: "Hobart Hurricanes — storm purple & violet",
  },
  "Renegade Red": {
    accent: "#CE0E2D",
    secondary: "#FF7F6A",
    tertiary: "#FF4D6D",
    blurb: "Melbourne Renegades — rebel red & coral",
  },
  "Star Green": {
    accent: "#00A357",
    secondary: "#10EC89",
    tertiary: "#3DD68C",
    blurb: "Melbourne Stars — emerald & jade",
  },
  "Scorcher Orange": {
    accent: "#F36F21",
    secondary: "#FF8C42",
    tertiary: "#FF4E2A",
    blurb: "Perth Scorchers — blazing orange & flame",
  },
  "Sixer Magenta": {
    accent: "#E0218A",
    secondary: "#F87FBC",
    tertiary: "#FF6FB5",
    blurb: "Sydney Sixers — magenta & fuchsia",
  },
  "Thunder Lime": {
    accent: "#85B812",
    secondary: "#62D926",
    tertiary: "#B5E550",
    blurb: "Sydney Thunder — fluoro lime & green",
  },
};

const SELECTION_KEY = "fpel-aging-theme";
const VARS_KEY = "fpel-aging-theme-vars";
const CUSTOM_KEY = "fpel-aging-custom";

/** Sentinel stored as the selection's theme name when a saved custom palette is active. */
export const CUSTOM_THEME = "__custom__";

/* ------------------------------ colour maths ------------------------------ */

function hexRgb(h: string): [number, number, number] {
  const s = h.replace("#", "");
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
  ];
}

/** "R G B" triplet for use inside rgb(var(--x) / alpha). */
function triplet(hex: string): string {
  return hexRgb(hex).join(" ");
}

/** Blend c1 toward c2 by fraction t (0 = c1, 1 = c2). */
function mix(c1: string, c2: string, t: number): string {
  const a = hexRgb(c1);
  const b = hexRgb(c2);
  return (
    "#" +
    a
      .map((x, i) =>
        Math.round(x + (b[i] - x) * t)
          .toString(16)
          .padStart(2, "0")
      )
      .join("")
  );
}

const shade = (c: string, t: number) => mix(c, "#000000", t);
const tint = (c: string, t: number) => mix(c, "#ffffff", t);

/* ------------------------------ palette build ----------------------------- */

/** Exact current app palette — used for the default theme in light mode. */
const SOLAR_LIGHT: Record<string, string> = {
  "--solar-50": "255 251 235",
  "--solar-100": "254 243 199",
  "--solar-200": "253 230 138",
  "--solar-300": "252 211 77",
  "--solar-400": "251 191 36",
  "--solar-500": "245 158 11",
  "--solar-600": "217 119 6",
  "--solar-700": "180 83 9",
  "--solar-800": "146 64 14",
  "--solar-900": "120 53 15",
  "--daylight-50": "240 249 255",
  "--daylight-100": "224 242 254",
  "--daylight-200": "186 230 253",
  "--daylight-300": "125 211 252",
  "--daylight-400": "56 189 248",
  "--daylight-500": "14 165 233",
  "--daylight-600": "2 132 199",
  "--daylight-700": "3 105 161",
  "--daylight-800": "7 89 133",
  "--daylight-900": "12 74 110",
  "--stone-50": "250 250 249",
  "--stone-100": "245 245 244",
  "--stone-200": "231 229 228",
  "--stone-300": "214 211 209",
  "--stone-400": "168 162 158",
  "--stone-500": "120 113 108",
  "--stone-600": "87 83 78",
  "--stone-700": "68 64 60",
  "--stone-800": "41 37 36",
  "--stone-900": "28 25 23",
  "--canvas": "250 250 247",
  "--ink": "28 25 23",
  "--surface": "255 255 255",
  "--grad-a": "255 251 235",
  "--grad-b": "254 243 199",
  "--grad-c": "224 242 254",
};

const LIGHT_STONE: Record<string, string> = {
  "--stone-50": "250 250 249",
  "--stone-100": "245 245 244",
  "--stone-200": "231 229 228",
  "--stone-300": "214 211 209",
  "--stone-400": "168 162 158",
  "--stone-500": "120 113 108",
  "--stone-600": "87 83 78",
  "--stone-700": "68 64 60",
  "--stone-800": "41 37 36",
  "--stone-900": "28 25 23",
};

/** Derive the full CSS-variable set for a theme + mode. */
export function buildCssVars(
  name: string,
  mode: ThemeMode
): Record<string, string> {
  if (name === DEFAULT_THEME && mode === "light") return { ...SOLAR_LIGHT };
  return buildCssVarsFromDef(THEMES[name] ?? THEMES[DEFAULT_THEME], mode);
}

/** Derive the full CSS-variable set from an explicit palette definition. */
export function buildCssVarsFromDef(
  def: ThemeDef,
  mode: ThemeMode
): Record<string, string> {
  const A = def.accent;
  const S = def.secondary;
  const T = def.tertiary;
  const vars: Record<string, string> = {};
  const scale = (prefix: string, values: Record<number, string>) => {
    for (const [k, v] of Object.entries(values)) {
      vars[`--${prefix}-${k}`] = triplet(v);
    }
  };

  if (mode === "light") {
    scale("solar", {
      50: tint(A, 0.94),
      100: tint(A, 0.87),
      200: tint(A, 0.75),
      300: tint(A, 0.55),
      400: tint(A, 0.3),
      500: A,
      600: shade(A, 0.12),
      700: shade(A, 0.28),
      800: shade(A, 0.42),
      900: shade(A, 0.55),
    });
    scale("daylight", {
      50: tint(S, 0.94),
      100: tint(S, 0.87),
      200: tint(S, 0.75),
      300: tint(S, 0.55),
      400: tint(S, 0.3),
      500: S,
      600: shade(S, 0.12),
      700: shade(S, 0.32),
      800: shade(S, 0.45),
      900: shade(S, 0.58),
    });
    Object.assign(vars, LIGHT_STONE);
    vars["--canvas"] = triplet(tint(A, 0.955));
    vars["--ink"] = "28 25 23";
    vars["--surface"] = "255 255 255";
    vars["--grad-a"] = triplet(tint(A, 0.94));
    vars["--grad-b"] = triplet(tint(A, 0.87));
    vars["--grad-c"] = triplet(tint(T, 0.88));
  } else {
    // Dark — deep shades of the accent for surfaces, tints for text.
    const G = mix(A, "#808080", 0.75); // near-neutral gray tinted by accent
    scale("solar", {
      50: shade(A, 0.78),
      100: shade(A, 0.68),
      200: shade(A, 0.55),
      300: shade(A, 0.35),
      400: A,
      500: tint(A, 0.08),
      600: tint(A, 0.22),
      700: tint(A, 0.45),
      800: tint(A, 0.6),
      900: tint(A, 0.75),
    });
    scale("daylight", {
      50: shade(S, 0.75),
      100: shade(S, 0.6),
      200: shade(S, 0.45),
      300: shade(S, 0.25),
      400: S,
      500: tint(S, 0.15),
      600: tint(S, 0.35),
      700: tint(S, 0.55),
      800: tint(S, 0.7),
      900: tint(S, 0.82),
    });
    scale("stone", {
      50: shade(G, 0.72),
      100: shade(G, 0.62),
      200: shade(G, 0.5),
      300: shade(G, 0.35),
      400: tint(G, 0.15),
      500: tint(G, 0.32),
      600: tint(G, 0.5),
      700: tint(G, 0.65),
      800: tint(G, 0.8),
      900: tint(G, 0.9),
    });
    vars["--canvas"] = triplet(shade(A, 0.9));
    vars["--ink"] = triplet(tint(G, 0.85));
    vars["--surface"] = triplet(shade(A, 0.8));
    vars["--grad-a"] = triplet(shade(A, 0.9));
    vars["--grad-b"] = triplet(shade(A, 0.84));
    vars["--grad-c"] = triplet(shade(T, 0.88));
  }
  return vars;
}

/* ------------------------------ apply/persist ----------------------------- */

export interface ThemeSelection {
  theme: string; // a named THEMES key, or CUSTOM_THEME
  mode: ThemeMode;
  customDef?: ThemeDef; // present when theme === CUSTOM_THEME
}

function isThemeDef(d: unknown): d is ThemeDef {
  const t = d as Partial<ThemeDef> | null;
  return (
    !!t &&
    typeof t.accent === "string" &&
    typeof t.secondary === "string" &&
    typeof t.tertiary === "string"
  );
}

export function getStoredTheme(): ThemeSelection {
  if (typeof window === "undefined") {
    return { theme: DEFAULT_THEME, mode: "light" };
  }
  try {
    const raw = JSON.parse(localStorage.getItem(SELECTION_KEY) ?? "null");
    const mode: ThemeMode = raw?.mode === "dark" ? "dark" : "light";
    // A saved custom palette.
    if (raw && raw.theme === CUSTOM_THEME) {
      const def = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? "null");
      if (isThemeDef(def)) {
        return { theme: CUSTOM_THEME, mode, customDef: def };
      }
    }
    // A named theme.
    if (raw && typeof raw.theme === "string" && THEMES[raw.theme]) {
      return { theme: raw.theme, mode };
    }
  } catch {
    // fall through to default
  }
  return { theme: DEFAULT_THEME, mode: "light" };
}

/** Write a computed variable set to <html> (no persistence). */
export function applyThemeVars(
  vars: Record<string, string>,
  mode: ThemeMode
): void {
  if (typeof window === "undefined") return;
  const root = document.documentElement;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.style.colorScheme = mode;
}

/** Apply a theme + mode to the document and persist the selection. */
export function applyTheme(theme: string, mode: ThemeMode): void {
  if (typeof window === "undefined") return;
  const vars = buildCssVars(theme, mode);
  applyThemeVars(vars, mode);
  localStorage.setItem(SELECTION_KEY, JSON.stringify({ theme, mode }));
  // The raw variable map is stored too, so the inline <script> in the
  // root layout can restore it before first paint (no flash).
  localStorage.setItem(
    VARS_KEY,
    JSON.stringify({ ...vars, "--color-scheme": mode })
  );
}

/**
 * Apply a custom palette (primary/accent, secondary, tertiary seeds).
 *
 * With `persist` false (default) it applies for this session only —
 * reloading restores the saved theme. With `persist` true the palette is
 * saved: it survives reloads and future sessions (and is restored without
 * a flash via the boot script, since the computed vars are stored too).
 */
export function applyCustomTheme(
  def: ThemeDef,
  mode: ThemeMode,
  persist = false
): void {
  if (typeof window === "undefined") return;
  const vars = buildCssVarsFromDef(def, mode);
  applyThemeVars(vars, mode);
  if (persist) {
    localStorage.setItem(
      SELECTION_KEY,
      JSON.stringify({ theme: CUSTOM_THEME, mode })
    );
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(def));
    localStorage.setItem(
      VARS_KEY,
      JSON.stringify({ ...vars, "--color-scheme": mode })
    );
  }
}

/** Re-apply whatever is stored (call once on app start). */
export function initTheme(): void {
  const sel = getStoredTheme();
  if (sel.theme === CUSTOM_THEME && sel.customDef) {
    applyCustomTheme(sel.customDef, sel.mode, true);
  } else {
    applyTheme(sel.theme, sel.mode);
  }
}
