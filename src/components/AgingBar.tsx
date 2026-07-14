"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { BUCKETS, type AgingRow } from "@/lib/types";
import { formatINRCompact, formatINR } from "@/lib/format";

const TOP_N = 10;

export default function AgingBar({ rows }: { rows: AgingRow[] }) {
  const top = [...rows]
    .sort((a, b) => b.balance - a.balance)
    .slice(0, TOP_N)
    .map((r) => ({
      ...r,
      shortName:
        r.name.length > 18 ? `${r.name.slice(0, 17)}…` : r.name || r.account,
    }));

  return (
    <ResponsiveContainer width="100%" height={360}>
      <BarChart
        data={top}
        layout="vertical"
        margin={{ top: 4, right: 24, bottom: 4, left: 8 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#fde68a" horizontal={false} />
        <XAxis
          type="number"
          tickFormatter={(v) => formatINRCompact(Number(v))}
          tick={{ fontSize: 11, fill: "#78716c" }}
        />
        <YAxis
          type="category"
          dataKey="shortName"
          width={130}
          tick={{ fontSize: 11, fill: "#44403c" }}
        />
        <Tooltip
          formatter={(value, name) => [formatINR(Number(value)), name]}
          labelFormatter={(label, payload) => {
            const row = payload?.[0]?.payload as AgingRow | undefined;
            return row ? `${row.name} (${row.account} · ${row.company})` : label;
          }}
          contentStyle={{
            borderRadius: 12,
            border: "1px solid #fde68a",
            background: "rgba(255,255,255,0.96)",
            fontSize: 13,
          }}
        />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        {BUCKETS.map((b) => (
          <Bar
            key={b.key}
            dataKey={b.key}
            name={b.label}
            stackId="aging"
            fill={b.color}
            radius={b.key === "b180p" ? [0, 4, 4, 0] : undefined}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
