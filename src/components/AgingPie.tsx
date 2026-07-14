"use client";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { BUCKETS, type AgingRow } from "@/lib/types";
import { formatINRCompact, formatINR } from "@/lib/format";

export default function AgingPie({ rows }: { rows: AgingRow[] }) {
  const data = BUCKETS.map((b) => ({
    name: b.label,
    value: Math.max(
      0,
      rows.reduce((sum, r) => sum + r[b.key], 0)
    ),
    color: b.color,
  })).filter((d) => d.value > 0);

  return (
    <ResponsiveContainer width="100%" height={320}>
      <PieChart>
        <Pie
          data={data}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={62}
          outerRadius={105}
          paddingAngle={2}
          strokeWidth={2}
          stroke="#ffffff"
          label={(entry) => formatINRCompact(Number(entry.value))}
          labelLine={false}
        >
          {data.map((d) => (
            <Cell key={d.name} fill={d.color} />
          ))}
        </Pie>
        <Tooltip
          formatter={(value) => formatINR(Number(value))}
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
  );
}
