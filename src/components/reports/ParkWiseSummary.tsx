"use client";

import { useMemo, useState } from "react";
import { Plus, Minus } from "lucide-react";
import { BUCKETS, type AgingRow, type BucketKey } from "@/lib/types";
import { formatNum } from "@/lib/format";
import ExportExcelButton from "@/components/ExportExcelButton";
import { fileTag, type CellValue } from "@/lib/excel";

type CustomerAgg = { name: string; total: number } & Record<BucketKey, number>;
type ParkGroup = {
  park: string;
  customers: CustomerAgg[];
  total: number;
} & Record<BucketKey, number>;

function emptyBuckets(): Record<BucketKey, number> {
  return { notDue: 0, b0_30: 0, b31_60: 0, b61_90: 0, b91_180: 0, b180p: 0 };
}

/** Page 4 — Park Wise Summary: collapsible park groups with customer rows. */
export default function ParkWiseSummary({
  rows,
  asOf,
}: {
  rows: AgingRow[];
  asOf?: string;
}) {
  const [open, setOpen] = useState<Set<string>>(new Set());

  const groups = useMemo(() => {
    const parks = new Map<string, Map<string, CustomerAgg>>();
    for (const r of rows) {
      const park = r.parkName || "Unassigned";
      let customers = parks.get(park);
      if (!customers) {
        customers = new Map();
        parks.set(park, customers);
      }
      const key = r.name || r.account;
      let c = customers.get(key);
      if (!c) {
        c = { name: key, total: 0, ...emptyBuckets() };
        customers.set(key, c);
      }
      for (const b of BUCKETS) {
        c[b.key] += r[b.key];
        c.total += r[b.key];
      }
    }
    const list: ParkGroup[] = [...parks.entries()].map(([park, customers]) => {
      const g: ParkGroup = {
        park,
        customers: [...customers.values()].sort((a, b) =>
          a.name.localeCompare(b.name)
        ),
        total: 0,
        ...emptyBuckets(),
      };
      for (const c of g.customers) {
        for (const b of BUCKETS) g[b.key] += c[b.key];
        g.total += c.total;
      }
      return g;
    });
    return list.sort((a, b) => a.park.localeCompare(b.park));
  }, [rows]);

  const totals = useMemo(() => {
    const t = { total: 0, ...emptyBuckets() };
    for (const g of groups) {
      for (const b of BUCKETS) t[b.key] += g[b.key];
      t.total += g.total;
    }
    return t;
  }, [groups]);

  function toggle(park: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(park)) next.delete(park);
      else next.add(park);
      return next;
    });
  }

  const hasParkData = groups.some((g) => g.park !== "Unassigned");

  // Excel export — each park's subtotal followed by its customer rows,
  // then a grand-total row (INR).
  const exportHeaders = [
    "Parkname",
    "Customer Name",
    ...BUCKETS.map((b) => b.label),
    "Total",
  ];
  const exportRows: CellValue[][] = [];
  for (const g of groups) {
    exportRows.push([
      g.park,
      "(Park total)",
      ...BUCKETS.map((b) => Math.round(g[b.key])),
      Math.round(g.total),
    ]);
    for (const c of g.customers) {
      exportRows.push([
        g.park,
        c.name,
        ...BUCKETS.map((b) => Math.round(c[b.key])),
        Math.round(c.total),
      ]);
    }
  }
  exportRows.push([
    "Total",
    "",
    ...BUCKETS.map((b) => Math.round(totals[b.key])),
    Math.round(totals.total),
  ]);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ExportExcelButton
          fileName={`Park_Wise_Summary_${fileTag(asOf)}.xlsx`}
          sheetName="Park Wise Summary"
          headers={exportHeaders}
          rows={exportRows}
          asOf={asOf}
          disabled={groups.length === 0}
        />
      </div>
      <section className="dash-card card p-0">
      {!hasParkData && (
        <p className="border-b border-solar-100 bg-solar-50 px-4 py-2.5 text-xs text-solar-800">
          Park names are not present in the aging data — grouping everything
          under &ldquo;Unassigned&rdquo;. Add a park name column to
          CustAgingStaging to enable this view.
        </p>
      )}
      <div className="scrollbar-thin max-h-[calc(100vh-16rem)] overflow-auto">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="bg-stone-100 text-left text-xs font-semibold text-stone-600">
              <th className="border-b border-stone-200 px-3 py-2.5">
                Parkname
              </th>
              {BUCKETS.map((b) => (
                <th
                  key={b.key}
                  className="border-b border-stone-200 px-3 py-2.5 text-right"
                >
                  {b.label}
                </th>
              ))}
              <th className="border-b border-stone-200 px-3 py-2.5 text-right">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => {
              const expanded = open.has(g.park);
              return (
                <FragmentRows
                  key={g.park}
                  group={g}
                  expanded={expanded}
                  onToggle={() => toggle(g.park)}
                />
              );
            })}
            {groups.length === 0 && (
              <tr>
                <td
                  colSpan={BUCKETS.length + 2}
                  className="px-3 py-8 text-center text-stone-400"
                >
                  No records match the current filters.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="sticky bottom-0">
            <tr className="border-t-2 border-stone-300 bg-white font-bold">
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

function FragmentRows({
  group: g,
  expanded,
  onToggle,
}: {
  group: ParkGroup;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      {/* Park header row */}
      <tr
        onClick={onToggle}
        className="cursor-pointer border-b border-solar-100 bg-solar-50/60 font-semibold hover:bg-solar-100/60"
      >
        <td className="px-3 py-2">
          <span className="inline-flex items-center gap-2">
            <span className="flex h-4 w-4 items-center justify-center rounded-sm border border-stone-300 bg-white text-stone-600">
              {expanded ? <Minus size={10} /> : <Plus size={10} />}
            </span>
            {g.park}
          </span>
        </td>
        {BUCKETS.map((b) => (
          <td key={b.key} className="px-3 py-2 text-right tabular-nums">
            {formatNum(g[b.key])}
          </td>
        ))}
        <td className="px-3 py-2 text-right tabular-nums">
          {formatNum(g.total)}
        </td>
      </tr>
      {/* Customer rows */}
      {expanded &&
        g.customers.map((c) => (
          <tr
            key={`${g.park}-${c.name}`}
            className="border-b border-solar-50 hover:bg-solar-50/40"
          >
            <td className="max-w-[320px] truncate px-3 py-1.5 pl-10 text-stone-600">
              {c.name}
            </td>
            {BUCKETS.map((b) => (
              <td
                key={b.key}
                className={`px-3 py-1.5 text-right tabular-nums ${
                  c[b.key] === 0 ? "text-stone-300" : ""
                }`}
              >
                {formatNum(c[b.key])}
              </td>
            ))}
            <td className="px-3 py-1.5 text-right font-medium tabular-nums">
              {formatNum(c.total)}
            </td>
          </tr>
        ))}
    </>
  );
}
