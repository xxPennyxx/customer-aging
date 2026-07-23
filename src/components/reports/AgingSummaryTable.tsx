"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { BUCKETS, type AgingRow, type BucketKey } from "@/lib/types";
import { formatNum } from "@/lib/format";
import ExportExcelButton from "@/components/ExportExcelButton";
import { fileTag, type CellValue } from "@/lib/excel";

type Agg = { name: string; total: number } & Record<BucketKey, number>;
type SortKey = keyof Agg;

/** Page 2 — Aging Summary: customer × bucket matrix with a grand-total row. */
export default function AgingSummaryTable({
  rows,
  asOf,
}: {
  rows: AgingRow[];
  asOf?: string;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortAsc, setSortAsc] = useState(true);

  const aggregated = useMemo(() => {
    const map = new Map<string, Agg>();
    for (const r of rows) {
      const key = r.name || r.account;
      let a = map.get(key);
      if (!a) {
        a = {
          name: key,
          notDue: 0,
          b0_30: 0,
          b31_60: 0,
          b61_90: 0,
          b91_180: 0,
          b180p: 0,
          total: 0,
        };
        map.set(key, a);
      }
      for (const b of BUCKETS) a[b.key] += r[b.key];
      a.total += BUCKETS.reduce((s, b) => s + r[b.key], 0);
    }
    const list = [...map.values()];
    list.sort((x, y) => {
      const xv = x[sortKey];
      const yv = y[sortKey];
      const cmp =
        typeof xv === "number" && typeof yv === "number"
          ? xv - yv
          : String(xv).localeCompare(String(yv));
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [rows, sortKey, sortAsc]);

  const totals = useMemo(() => {
    const t: Record<string, number> = { total: 0 };
    for (const b of BUCKETS) t[b.key] = 0;
    for (const a of aggregated) {
      for (const b of BUCKETS) t[b.key] += a[b.key];
      t.total += a.total;
    }
    return t;
  }, [aggregated]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === "name");
    }
  }

  const headers: { key: SortKey; label: string; numeric?: boolean }[] = [
    { key: "name", label: "Customer Name" },
    ...BUCKETS.map((b) => ({
      key: b.key as SortKey,
      label: b.label,
      numeric: true,
    })),
    { key: "total", label: "Total", numeric: true },
  ];

  // Excel export — customer × bucket matrix with a grand-total row (INR).
  const exportHeaders = headers.map((h) => h.label);
  const exportRows: CellValue[][] = [
    ...aggregated.map((a) => [
      a.name,
      ...BUCKETS.map((b) => Math.round(a[b.key])),
      Math.round(a.total),
    ]),
    [
      "Total",
      ...BUCKETS.map((b) => Math.round(totals[b.key])),
      Math.round(totals.total),
    ],
  ];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ExportExcelButton
          fileName={`Aging_Summary_${fileTag(asOf)}.xlsx`}
          sheetName="Aging Summary"
          headers={exportHeaders}
          rows={exportRows}
          asOf={asOf}
          disabled={aggregated.length === 0}
        />
      </div>
      <section className="dash-card card p-0">
      <div className="scrollbar-thin max-h-[calc(100vh-11rem)] overflow-auto">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="bg-stone-100 text-left text-xs font-semibold text-stone-600">
              {headers.map((h) => (
                <th
                  key={h.key}
                  onClick={() => toggleSort(h.key)}
                  className={`cursor-pointer select-none border-b border-stone-200 px-3 py-2.5 hover:text-solar-700 ${
                    h.numeric ? "text-right" : ""
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    {h.label}
                    <ArrowUpDown
                      size={11}
                      className={
                        sortKey === h.key ? "text-solar-600" : "opacity-30"
                      }
                    />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {aggregated.map((a, i) => (
              <tr
                key={a.name}
                className={`border-b border-solar-50 hover:bg-solar-50/60 ${
                  i % 2 ? "bg-stone-50/50" : ""
                }`}
              >
                <td className="max-w-[320px] truncate px-3 py-1 font-medium">
                  {a.name}
                </td>
                {BUCKETS.map((b) => (
                  <td
                    key={b.key}
                    className={`px-3 py-1 text-right tabular-nums ${
                      a[b.key] === 0 ? "text-stone-300" : ""
                    }`}
                  >
                    {formatNum(a[b.key])}
                  </td>
                ))}
                <td className="px-3 py-1 text-right font-semibold tabular-nums">
                  {formatNum(a.total)}
                </td>
              </tr>
            ))}
            {aggregated.length === 0 && (
              <tr>
                <td
                  colSpan={headers.length}
                  className="px-3 py-8 text-center text-stone-400"
                >
                  No customers match the current filters.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="sticky bottom-0">
            <tr className="border-t-2 border-stone-300 bg-white text-sm font-bold">
              <td className="px-3 py-2">Total</td>
              {BUCKETS.map((b) => (
                <td key={b.key} className="px-3 py-2 text-right tabular-nums">
                  {formatNum(totals[b.key])}
                </td>
              ))}
              <td className="px-3 py-2 text-right tabular-nums">
                {formatNum(totals.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      </section>
    </div>
  );
}
