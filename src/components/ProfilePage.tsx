"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays,
  Database,
  DownloadCloud,
  Loader2,
  RotateCcw,
  Save,
} from "lucide-react";

interface SnapshotInfo {
  asOf: string;
  syncedAt: string;
  rowCount: number;
}

interface Props {
  /** Called after the parameter date changes or a sync completes. */
  onDataChanged: () => void;
}

function fmtDate(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Profile — controls which as-of date the app displays and the manual
 * month-end update from the POWERBI server into agingappDB.
 */
export default function ProfilePage({ onDataChanged }: Props) {
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [parameterDate, setParameterDate] = useState<string | null>(null);
  const [pickedDate, setPickedDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadProfile() {
    try {
      const res = await fetch("/api/aging/profile", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load profile");
      setSnapshots(data.snapshots);
      setParameterDate(data.parameterDate);
      setPickedDate(data.parameterDate ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile");
    }
  }

  useEffect(() => {
    loadProfile();
  }, []);

  async function saveParameter(date: string | null) {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/aging/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parameterDate: date }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save");
      setParameterDate(data.parameterDate);
      setPickedDate(data.parameterDate ?? "");
      setSnapshots(data.snapshots);
      setMessage(
        data.parameterDate
          ? `Parameter date set — the app now shows aging as of ${fmtDate(
              data.parameterDate
            )} (nearest snapshot on or before it).`
          : "Parameter date cleared — the app shows the latest snapshot."
      );
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function syncNow() {
    setSyncing(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/aging/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sync failed");
      setMessage(
        `Updated from POWERBI — ${data.snapshot.rowCount} rows stored as of ${fmtDate(
          data.snapshot.asOf
        )}.`
      );
      await loadProfile();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {(message || error) && (
        <div
          className={`dash-card card p-4 text-sm ${
            error
              ? "border-red-100 bg-red-50/80 text-red-800"
              : "border-emerald-100 bg-emerald-50/80 text-emerald-800"
          }`}
        >
          {error ?? message}
        </div>
      )}

      {/* Parameter date */}
      <section className="dash-card card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <CalendarDays size={18} className="text-solar-600" />
          <h2 className="text-sm font-bold text-daylight-700">
            Parameter date
          </h2>
        </div>
        <p className="text-xs text-stone-500">
          Set the as-of date the whole app displays. For example, pick 30
          April to see aging data as of 30-04. The app uses the nearest
          stored snapshot on or before this date. Clear it to always show
          the latest snapshot.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={pickedDate}
            onChange={(e) => setPickedDate(e.target.value)}
            className="rounded-lg border border-solar-200 px-3 py-1.5 text-xs outline-none focus:border-solar-400"
          />
          <button
            onClick={() => pickedDate && saveParameter(pickedDate)}
            disabled={saving || !pickedDate}
            className="flex items-center gap-1.5 rounded-lg bg-solar-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-solar-600 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Save size={13} />
            )}
            Apply
          </button>
          {parameterDate && (
            <button
              onClick={() => saveParameter(null)}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-lg border border-solar-200 px-3 py-1.5 text-xs text-stone-600 hover:bg-solar-50 disabled:opacity-50"
            >
              <RotateCcw size={13} />
              Clear (show latest)
            </button>
          )}
        </div>
        <p className="text-[11px] text-stone-400">
          Current:{" "}
          {parameterDate
            ? `showing data as of ${fmtDate(parameterDate)}`
            : "showing the latest snapshot"}
        </p>
      </section>

      {/* Monthly update */}
      <section className="dash-card card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <DownloadCloud size={18} className="text-solar-600" />
          <h2 className="text-sm font-bold text-daylight-700">
            Monthly data update
          </h2>
        </div>
        <p className="text-xs text-stone-500">
          Trigger this on the last date of every month. It pulls the full
          aging dataset from the POWERBI server (BYOD) and stores it in the
          app database under today&apos;s date, replacing any existing data
          for that date.
        </p>
        <button
          onClick={syncNow}
          disabled={syncing}
          className="flex items-center gap-1.5 rounded-lg bg-solar-500 px-4 py-2 text-xs font-semibold text-white hover:bg-solar-600 disabled:opacity-50"
        >
          {syncing ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <DownloadCloud size={13} />
          )}
          {syncing ? "Updating from POWERBI…" : "Update data now"}
        </button>
      </section>

      {/* Stored snapshots */}
      <section className="dash-card card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Database size={18} className="text-solar-600" />
          <h2 className="text-sm font-bold text-daylight-700">
            Stored snapshots
          </h2>
        </div>
        {snapshots.length === 0 ? (
          <p className="text-xs text-stone-400">
            No snapshots stored yet — run an update.
          </p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-solar-100 text-[10px] uppercase tracking-wide text-stone-400">
                <th className="py-2 pr-4">As of</th>
                <th className="py-2 pr-4">Rows</th>
                <th className="py-2 pr-4">Last updated</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody>
              {snapshots.map((s) => (
                <tr key={s.asOf} className="border-b border-solar-50">
                  <td className="py-2 pr-4 font-semibold text-daylight-700">
                    {fmtDate(s.asOf)}
                  </td>
                  <td className="py-2 pr-4">{s.rowCount.toLocaleString("en-IN")}</td>
                  <td className="py-2 pr-4 text-stone-500">
                    {new Date(s.syncedAt).toLocaleString("en-IN", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => saveParameter(s.asOf)}
                      disabled={saving}
                      className="rounded-md border border-solar-200 px-2 py-1 text-[11px] text-solar-800 hover:bg-solar-50 disabled:opacity-50"
                    >
                      View this date
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
