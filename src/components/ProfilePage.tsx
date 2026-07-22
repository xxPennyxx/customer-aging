"use client";

import { useEffect, useState } from "react";
import { Check, Moon, Palette, Pipette, RotateCcw, Save, Sun } from "lucide-react";
import {
  applyCustomTheme,
  applyTheme,
  CUSTOM_THEME,
  DEFAULT_THEME,
  getStoredTheme,
  THEMES,
  type ThemeMode,
} from "@/lib/theme";

/**
 * Profile — appearance settings: Light/Dark mode plus colour themes
 * (FPEL default + one for each of the 8 Big Bash League teams).
 * The selection is personal to this browser (saved in localStorage).
 */
const DEFAULT_CUSTOM = {
  primary: THEMES[DEFAULT_THEME].accent,
  secondary: THEMES[DEFAULT_THEME].secondary,
  accent: THEMES[DEFAULT_THEME].tertiary,
};

export default function ProfilePage() {
  const [theme, setTheme] = useState("Solar Daylight");
  const [mode, setMode] = useState<ThemeMode>("light");
  const [ready, setReady] = useState(false);

  // Custom palette state. `customActive` = applied now; `customSaved` =
  // persisted across sessions.
  const [custom, setCustom] = useState(DEFAULT_CUSTOM);
  const [customActive, setCustomActive] = useState(false);
  const [customSaved, setCustomSaved] = useState(false);

  // Read the stored selection after mount (avoids SSR mismatch).
  useEffect(() => {
    const sel = getStoredTheme();
    setMode(sel.mode);
    if (sel.theme === CUSTOM_THEME && sel.customDef) {
      // A saved custom palette is the active theme.
      setCustomActive(true);
      setCustomSaved(true);
      setTheme(DEFAULT_THEME);
      setCustom({
        primary: sel.customDef.accent,
        secondary: sel.customDef.secondary,
        accent: sel.customDef.tertiary,
      });
    } else {
      setTheme(sel.theme);
      const def = THEMES[sel.theme] ?? THEMES[DEFAULT_THEME];
      setCustom({
        primary: def.accent,
        secondary: def.secondary,
        accent: def.tertiary,
      });
    }
    setReady(true);
  }, []);

  function customDef() {
    return {
      accent: custom.primary,
      secondary: custom.secondary,
      tertiary: custom.accent,
      blurb: "Custom",
    };
  }

  function pickMode(m: ThemeMode) {
    setMode(m);
    // Keep whichever palette is active — the custom one takes precedence.
    // If the custom palette is saved, persist the mode change too.
    if (customActive) applyCustomTheme(customDef(), m, customSaved);
    else applyTheme(theme, m);
  }

  function pickTheme(t: string) {
    setTheme(t);
    setCustomActive(false);
    setCustomSaved(false);
    applyTheme(t, mode);
  }

  /** Apply the custom palette for this session only (not persisted). */
  function applyCustom() {
    setCustomActive(true);
    setCustomSaved(false);
    applyCustomTheme(customDef(), mode, false);
  }

  /** Save the custom palette so it persists across reloads and sessions. */
  function saveCustom() {
    setCustomActive(true);
    setCustomSaved(true);
    applyCustomTheme(customDef(), mode, true);
  }

  /** Revert to whatever theme is currently stored. */
  function resetToSaved() {
    const sel = getStoredTheme();
    setMode(sel.mode);
    if (sel.theme === CUSTOM_THEME && sel.customDef) {
      setCustomActive(true);
      setCustomSaved(true);
      setCustom({
        primary: sel.customDef.accent,
        secondary: sel.customDef.secondary,
        accent: sel.customDef.tertiary,
      });
      applyCustomTheme(sel.customDef, sel.mode, true);
    } else {
      setCustomActive(false);
      setCustomSaved(false);
      setTheme(sel.theme);
      applyTheme(sel.theme, sel.mode);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Mode */}
      <section className="dash-card card space-y-4 p-6">
        <div className="flex items-center gap-2">
          {mode === "dark" ? (
            <Moon size={18} className="text-solar-600" />
          ) : (
            <Sun size={18} className="text-solar-600" />
          )}
          <h2 className="text-sm font-bold text-daylight-700">Mode</h2>
        </div>
        <div className="flex gap-2">
          {(["light", "dark"] as const).map((m) => (
            <button
              key={m}
              onClick={() => pickMode(m)}
              disabled={!ready}
              className={`flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                mode === m
                  ? "border-solar-400 bg-solar-500 text-white"
                  : "border-solar-200 bg-white text-stone-600 hover:bg-solar-50"
              }`}
            >
              {m === "light" ? <Sun size={13} /> : <Moon size={13} />}
              {m === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
      </section>

      {/* Theme */}
      <section className="dash-card card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Palette size={18} className="text-solar-600" />
          <h2 className="text-sm font-bold text-daylight-700">Theme</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(THEMES).map(([name, def]) => {
            const active = !customActive && theme === name;
            return (
              <button
                key={name}
                onClick={() => pickTheme(name)}
                disabled={!ready}
                className={`rounded-xl border p-4 text-left transition disabled:opacity-50 ${
                  active
                    ? "border-solar-400 bg-solar-50 ring-2 ring-solar-400"
                    : "border-solar-100 bg-white hover:border-solar-300"
                }`}
              >
                <span className="flex items-center justify-between">
                  <span className="flex gap-1.5">
                    {[def.accent, def.secondary, def.tertiary].map((c) => (
                      <span
                        key={c}
                        className="h-5 w-5 rounded-full border border-black/10"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </span>
                  {active && <Check size={15} className="text-solar-600" />}
                </span>
                <span className="mt-2 block text-xs font-bold text-ink">
                  {name}
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-stone-500">
                  {def.blurb}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom theme (session only) */}
      <section className="dash-card card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Pipette size={18} className="text-solar-600" />
          <h2 className="text-sm font-bold text-daylight-700">Custom theme</h2>
          {customActive && (
            <span className="rounded-full bg-solar-50 px-2 py-0.5 text-[10px] font-bold text-solar-700">
              Active
            </span>
          )}
          {customSaved && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
              Saved
            </span>
          )}
        </div>
        <p className="text-xs text-stone-500">
          Pick your own Primary, Secondary and Accent colours.{" "}
          <span className="font-semibold">Apply</span> to preview for this
          session, or <span className="font-semibold">Save</span> to keep it —
          a saved theme persists across reloads and future sessions.
        </p>

        <div className="grid gap-4 sm:grid-cols-3">
          {(
            [
              ["primary", "Primary", "Drives the main brand colour"],
              ["secondary", "Secondary", "Charts & secondary accents"],
              ["accent", "Accent", "Gradient highlight"],
            ] as const
          ).map(([key, label, hint]) => (
            <label
              key={key}
              className="flex items-center gap-3 rounded-xl border border-solar-100 bg-white p-3"
            >
              <input
                type="color"
                value={custom[key]}
                disabled={!ready}
                onChange={(e) =>
                  setCustom((c) => ({ ...c, [key]: e.target.value }))
                }
                className="h-10 w-10 shrink-0 cursor-pointer rounded-md border border-solar-200 bg-white disabled:opacity-50"
                aria-label={`${label} colour`}
              />
              <span className="min-w-0">
                <span className="block text-xs font-bold text-ink">
                  {label}
                </span>
                <span className="block text-[10px] leading-snug text-stone-400">
                  {hint}
                </span>
                <span className="block text-[10px] font-mono uppercase text-stone-500">
                  {custom[key]}
                </span>
              </span>
            </label>
          ))}
        </div>

        {/* Live preview */}
        <div
          className="flex items-center gap-2 rounded-xl border border-solar-100 p-3"
          style={{
            backgroundImage: `linear-gradient(135deg, ${custom.primary}22 0%, ${custom.secondary}22 50%, ${custom.accent}33 100%)`,
          }}
        >
          {[custom.primary, custom.secondary, custom.accent].map((c) => (
            <span
              key={c}
              className="h-6 w-6 rounded-full border border-black/10"
              style={{ backgroundColor: c }}
            />
          ))}
          <span className="ml-auto text-[11px] text-stone-500">Preview</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={applyCustom}
            disabled={!ready}
            className="flex items-center gap-1.5 rounded-lg border border-solar-300 bg-white px-4 py-2 text-xs font-semibold text-solar-800 hover:bg-solar-50 disabled:opacity-50"
          >
            <Pipette size={13} />
            Apply for this session
          </button>
          <button
            onClick={saveCustom}
            disabled={!ready}
            className="flex items-center gap-1.5 rounded-lg bg-solar-500 px-4 py-2 text-xs font-semibold text-white hover:bg-solar-600 disabled:opacity-50"
          >
            <Save size={13} />
            Save theme
          </button>
          <button
            onClick={resetToSaved}
            disabled={!ready || !customActive}
            className="flex items-center gap-1.5 rounded-lg border border-solar-200 px-3 py-2 text-xs text-stone-600 hover:bg-solar-50 disabled:opacity-50"
          >
            <RotateCcw size={13} />
            Reset to saved theme
          </button>
        </div>
      </section>
    </div>
  );
}
