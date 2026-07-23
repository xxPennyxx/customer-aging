"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown } from "lucide-react";
import { BUCKETS, rowTotal, type AgingRow } from "@/lib/types";
import { formatNum } from "@/lib/format";
import ExportExcelButton from "@/components/ExportExcelButton";
import { fileTag, type CellValue } from "@/lib/excel";

type SortKey = keyof AgingRow | "total";

/** Page 5 — Customer Wise Aging by Legal Entity. */
export default function CustomerEntityTable({
  rows,
  asOf,
}: {
  rows: AgingRow[];
  asOf?: string;
}) {
  const [sortKey, setSortKey] = useState<SortKey>("company");
  const [sortAsc, setSortAsc] = useState(false);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = sortKey === "total" ? rowTotal(a) : a[sortKey];
      const bv = sortKey === "total" ? rowTotal(b) : b[sortKey];
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortKey, sortAsc]);

  const totals = useMemo(() => {
    const t: Record<string, number> = { total: 0 };
    for (const b of BUCKETS) t[b.key] = 0;
    for (const r of rows) {
      for (const b of BUCKETS) t[b.key] += r[b.key];
      t.total += rowTotal(r);
    }
    return t;
  }, [rows]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === "name" || key === "entityName");
    }
  }

  const headers: { key: SortKey; label: string; numeric?: boolean }[] = [
    { key: "name", label: "Customer Name" },
    { key: "company", label: "Entity Code" },
    { key: "entityName", label: "Entity Name" },
    ...BUCKETS.map((b) => ({
      key: b.key as SortKey,
      label: b.label,
      numeric: true,
    })),
    { key: "total", label: "Total", numeric: true },
  ];

  // Excel export — one row per customer/entity, with a grand-total row (INR).
  const exportHeaders = headers.map((h) => h.label);
  const exportRows: CellValue[][] = [
    ...sorted.map((r) => [
      r.name || r.account,
      r.company.toUpperCase(),
      r.entityName || "",
      ...BUCKETS.map((b) => Math.round(r[b.key])),
      Math.round(rowTotal(r)),
    ]),
    [
      "Total",
      "",
      "",
      ...BUCKETS.map((b) => Math.round(totals[b.key])),
      Math.round(totals.total),
    ],
  ];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ExportExcelButton
          fileName={`Customer_Wise_Aging_${fileTag(asOf)}.xlsx`}
          sheetName="Customer Wise Aging"
          headers={exportHeaders}
          rows={exportRows}
          asOf={asOf}
          disabled={sorted.length === 0}
        />
      </div>
      <section className="dash-card card p-0">
      <div className="scrollbar-thin max-h-[calc(100vh-16rem)] overflow-auto">
        <table className="w-full min-w-[1180px] text-sm">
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
            {sorted.map((r, i) => (
              <tr
                key={`${r.company}-${r.account}-${i}`}
                className={`border-b border-solar-50 hover:bg-solar-50/60 ${
                  i % 2 ? "bg-stone-50/50" : ""
                }`}
              >
                <td className="max-w-[280px] truncate px-3 py-1.5 font-medium">
                  {r.name || r.account}
                </td>
                <td className="px-3 py-1.5 text-stone-600">
                  {r.company.toUpperCase()}
                </td>
                <td className="max-w-[260px] truncate px-3 py-1.5 text-stone-600">
                  {r.entityName || "—"}
                </td>
                {BUCKETS.map((b) => (
                  <td
                    key={b.key}
                    className={`px-3 py-1.5 text-right tabular-nums ${
                      r[b.key] === 0 ? "text-stone-300" : ""
                    }`}
                  >
                    {formatNum(r[b.key])}
                  </td>
                ))}
                <td className="px-3 py-1.5 text-right font-semibold tabular-nums">
                  {formatNum(rowTotal(r))}
                </td>
              </tr>
            ))}
            {sorted.length === 0 && (
              <tr>
                <td
                  colSpan={headers.length}
                  className="px-3 py-8 text-center text-stone-400"
                >
                  No records match the current filters.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="sticky bottom-0">
            <tr className="border-t-2 border-stone-300 bg-white font-bold">
              <td className="px-3 py-2" colSpan={3}>
                Total
              </td>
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
