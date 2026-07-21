"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Loader2, Network, Search } from "lucide-react";

interface ParkRelation {
  legalEntityCode: string;
  legalEntityName: string;
  parkName: string;
}

/**
 * SPV Park Relationship — the SPV (legal entity) ↔ solar park mapping,
 * read live from FPELSPVParkRelationshipStaging on the POWERBI server:
 *
 *   SELECT LEGALENTITYCODE, LEGALENTITYName, DESCRIPTION [Parkname]
 *   FROM FPELSPVParkRelationshipStaging ORDER BY LEGALENTITYCODE
 *
 * (latest execution batch per legal entity code).
 */
export default function SpvParkRelationship() {
  const [parks, setParks] = useState<ParkRelation[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/parks", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to load");
        if (!cancelled) setParks(data.parks as ParkRelation[]);
      } catch (e) {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    if (!parks) return [];
    const q = query.trim().toLowerCase();
    if (!q) return parks;
    return parks.filter(
      (p) =>
        p.legalEntityCode.toLowerCase().includes(q) ||
        p.legalEntityName.toLowerCase().includes(q) ||
        p.parkName.toLowerCase().includes(q)
    );
  }, [parks, query]);

  if (loading) {
    return (
      <div className="card flex items-center justify-center gap-3 p-16 text-stone-500">
        <Loader2 className="animate-spin text-solar-500" />
        Loading park relationships…
      </div>
    );
  }

  if (error) {
    return (
      <div className="card flex items-start gap-3 border-red-100 bg-red-50/80 p-5 text-sm text-red-800">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        <div>
          <p className="font-medium">Could not load park relationships</p>
          <p className="mt-1 text-red-700/80">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <section className="dash-card card space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Network size={18} className="text-solar-600" />
          <h2 className="text-sm font-bold text-daylight-700">
            SPV ↔ Park mapping
          </h2>
          <span className="rounded-full bg-solar-50 px-2 py-0.5 text-[11px] font-semibold text-solar-700">
            {filtered.length.toLocaleString("en-IN")}
            {query ? ` / ${(parks?.length ?? 0).toLocaleString("en-IN")}` : ""}
          </span>
        </div>
        <label className="relative">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search code, entity or park…"
            className="w-64 rounded-lg border border-solar-200 py-1.5 pl-8 pr-3 text-xs outline-none focus:border-solar-400"
          />
        </label>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-solar-100 text-[10px] uppercase tracking-wide text-stone-400">
              <th className="py-2 pr-4">Legal Entity Code</th>
              <th className="py-2 pr-4">Legal Entity Name</th>
              <th className="py-2 pr-4">Park Name</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p, i) => (
              <tr
                key={`${p.legalEntityCode}-${i}`}
                className="border-b border-solar-50 hover:bg-solar-50/50"
              >
                <td className="py-2.5 pr-4 font-semibold text-daylight-700">
                  {p.legalEntityCode || "—"}
                </td>
                <td className="py-2.5 pr-4 text-stone-600">
                  {p.legalEntityName || "—"}
                </td>
                <td className="py-2.5 pr-4 text-stone-600">
                  {p.parkName || "—"}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={3}
                  className="py-8 text-center text-[11px] text-stone-400"
                >
                  {query ? "No matches." : "No park relationships found."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-stone-400">
        Source: FPELSPVParkRelationshipStaging (POWERBI), latest execution
        batch per legal entity code, ordered by Legal Entity Code.
      </p>
    </section>
  );
}
