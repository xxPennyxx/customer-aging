"use client";

import { useMemo } from "react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  LabelList,
  PieChart,
  Pie,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { BUCKETS, rowTotal, type AgingRow } from "@/lib/types";
import { formatLakhs, formatINR } from "@/lib/format";

/** Page 1 — Aging Interval Summary: KPI strip + bar + donut (values in lakhs). */
export default function IntervalSummary({ rows }: { rows: AgingRow[] }) {
  const data = useMemo(
    () =>
      BUCKETS.map((b) => ({
        name: b.label,
        color: b.color,
        value: rows.reduce((s, r) => s + r[b.key], 0),
      })),
    [rows]
  );
  const total = data.reduce((s, d) => s + d.value, 0);
  const pieData = data.filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {data.map((d) => (
          <div
            key={d.name}
            className="dash-card card border-l-4 p-4 text-center"
            style={{ borderLeftColor: d.color }}
          >
            <p className="text-xs text-stone-500">{d.name}</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {formatLakhs(d.value)}
            </p>
          </div>
        ))}
        <div className="dash-card card border-l-4 border-l-stone-700 bg-stone-50 p-4 text-center">
          <p className="text-xs text-stone-500">Total</p>
          <p className="mt-1 text-xl font-bold tabular-nums">
            {formatLakhs(total)}
          </p>
        </div>
      </div>
      <p className="-mt-4 text-right text-[11px] text-stone-400">
        All figures in ₹ Lakhs
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Bar */}
        <section className="dash-card card p-5">
          <h2 className="mb-2 text-sm font-semibold text-stone-700">
            Aging Summary in Lakhs
          </h2>
          <ResponsiveContainer width="100%" height={340}>
            <BarChart
              data={data}
              margin={{ top: 24, right: 16, bottom: 4, left: 8 }}
            >
              <XAxis
                dataKey="name"
                tick={{ fontSize: 12, fill: "#44403c" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis hide />
              <Tooltip
                formatter={(v) => [formatINR(Number(v)), "Outstanding"]}
                contentStyle={{
                  borderRadius: 12,
                  border: "1px solid #fde68a",
                  background: "rgba(255,255,255,0.96)",
                  fontSize: 13,
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                <LabelList
                  dataKey="value"
                  position="top"
                  formatter={(v) => formatLakhs(Number(v))}
                  style={{ fontSize: 11, fill: "#44403c" }}
                />
                {data.map((d) => (
                  <Cell key={d.name} fill={d.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>

        {/* Donut */}
        <section className="dash-card card p-5">
          <h2 className="mb-2 text-sm font-semibold text-stone-700">
            Aging Summary in Lakhs
          </h2>
          <div className="relative">
            <ResponsiveContainer width="100%" height={340}>
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={78}
                  outerRadius={118}
                  paddingAngle={1}
                  strokeWidth={2}
                  stroke="#ffffff"
                  label={(entry) =>
                    `${formatLakhs(Number(entry.value))} (${(
                      ((Number(entry.value) || 0) / (total || 1)) *
                      100
                    ).toFixed(2)}%)`
                  }
                  labelLine
                >
                  {pieData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v) => formatINR(Number(v))}
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #fde68a",
                    background: "rgba(255,255,255,0.96)",
                    fontSize: 13,
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  wrapperStyle={{ fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center pb-8">
              <span className="text-2xl font-bold tabular-nums">
                {formatLakhs(total)}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
