"use client";

import { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  LabelList,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { rowTotal, type AgingRow } from "@/lib/types";
import { formatLakhs, formatINR } from "@/lib/format";
import ExportExcelButton from "@/components/ExportExcelButton";
import { fileTag, type CellValue } from "@/lib/excel";

const BAR_COLOR = "#4e79a7";

/** Page 3 — Top 10 Aging Customers: horizontal bars + ranking table (lakhs). */
export default function Top10Customers({
  rows,
  asOf,
}: {
  rows: AgingRow[];
  asOf?: string;
}) {
  const top = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of rows) {
      const key = r.name || r.account;
      map.set(key, (map.get(key) ?? 0) + rowTotal(r));
    }
    return [...map.entries()]
      .map(([name, total]) => ({
        name,
        total,
        shortName: name.length > 26 ? `${name.slice(0, 25)}…` : name,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [rows]);

  const grandTotal = top.reduce((s, t) => s + t.total, 0);

  // Excel export — the right-hand ranking table only (values in lakhs).
  const exportHeaders = ["Customer Name", "Total (In Lakhs)"];
  const exportRows: CellValue[][] = [
    ...top.map((t) => [t.name, Math.round(t.total / 1_00_000)] as CellValue[]),
    ["Total", Math.round(grandTotal / 1_00_000)],
  ];

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <ExportExcelButton
          fileName={`Top10_Aging_Customers_${fileTag(asOf)}.xlsx`}
          sheetName="Top 10"
          headers={exportHeaders}
          rows={exportRows}
          asOf={asOf}
          disabled={top.length === 0}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
      {/* Chart */}
      <section className="dash-card card p-5 lg:col-span-3">
        <h2 className="mb-2 text-sm font-semibold text-stone-700">
          Top 10 Customers Aging in Lakhs
        </h2>
        <ResponsiveContainer width="100%" height={480}>
          <BarChart
            data={top}
            layout="vertical"
            margin={{ top: 4, right: 48, bottom: 4, left: 8 }}
          >
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="shortName"
              width={180}
              tick={{ fontSize: 11, fill: "#44403c" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              formatter={(v) => [formatINR(Number(v)), "Outstanding"]}
              labelFormatter={(label, payload) =>
                (payload?.[0]?.payload as { name?: string })?.name ?? label
              }
              contentStyle={{
                borderRadius: 12,
                border: "1px solid #fde68a",
                background: "rgba(255,255,255,0.96)",
                fontSize: 13,
              }}
            />
            <Bar dataKey="total" fill={BAR_COLOR} radius={[0, 3, 3, 0]}>
              <LabelList
                dataKey="total"
                position="right"
                formatter={(v) => formatLakhs(Number(v))}
                style={{ fontSize: 11, fill: "#44403c" }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </section>

      {/* Ranking table */}
      <section className="dash-card card p-0 lg:col-span-2">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-stone-100 text-left text-xs font-semibold text-stone-600">
              <th className="border-b border-stone-200 px-3 py-2.5">
                Customer Name
              </th>
              <th className="border-b border-stone-200 px-3 py-2.5 text-right">
                Total (In Lakhs)
              </th>
            </tr>
          </thead>
          <tbody>
            {top.map((t, i) => (
              <tr
                key={t.name}
                className={`border-b border-solar-50 hover:bg-solar-50/60 ${
                  i % 2 ? "bg-stone-50/50" : ""
                }`}
              >
                <td className="max-w-[280px] truncate px-3 py-2">{t.name}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {formatLakhs(t.total)}
                </td>
              </tr>
            ))}
            {top.length === 0 && (
              <tr>
                <td colSpan={2} className="px-3 py-8 text-center text-stone-400">
                  No customers match the current filters.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-stone-300 font-bold">
              <td className="px-3 py-2">Total</td>
              <td className="px-3 py-2 text-right tabular-nums">
                {formatLakhs(grandTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>
      </div>
    </div>
  );
}
