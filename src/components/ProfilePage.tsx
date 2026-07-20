"use client";

import { useEffect, useState } from "react";
import { Check, Moon, Palette, Sun } from "lucide-react";
import {
  applyTheme,
  getStoredTheme,
  THEMES,
  type ThemeMode,
} from "@/lib/theme";

/**
 * Profile — appearance settings: Light/Dark mode plus colour themes
 * (FPEL default + one for each of the 8 Big Bash League teams).
 * The selection is personal to this browser (saved in localStorage).
 */
export default function ProfilePage() {
  const [theme, setTheme] = useState("Solar Daylight");
  const [mode, setMode] = useState<ThemeMode>("light");
  const [ready, setReady] = useState(false);

  // Read the stored selection after mount (avoids SSR mismatch).
  useEffect(() => {
    const sel = getStoredTheme();
    setTheme(sel.theme);
    setMode(sel.mode);
    setReady(true);
  }, []);

  function pickMode(m: ThemeMode) {
    setMode(m);
    applyTheme(theme, m);
  }

  function pickTheme(t: string) {
    setTheme(t);
    applyTheme(t, mode);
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
        <p className="text-xs text-stone-500">
          Pick a colour theme — the FPEL default or one for each of the 8
          Big Bash League teams. Your choice is saved on this browser.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(THEMES).map(([name, def]) => {
            const active = theme === name;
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
    </div>
  );
}
