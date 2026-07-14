"use client";

import { useMemo, useState } from "react";
import { ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { BUCKETS, type AgingRow } from "@/lib/types";
import { formatINR } from "@/lib/format";

const PAGE_SIZE = 15;

type SortKey = keyof AgingRow;

export default function DataTable({ rows }: { rows: AgingRow[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("balance");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [rows, sortKey, sortAsc]);

  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (key === sortKey) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
    setPage(0);
  }

  const headers: { key: SortKey; label: string; numeric?: boolean }[] = [
    { key: "company", label: "Company" },
    { key: "account", label: "Account" },
    { key: "name", label: "Customer" },
    { key: "balance", label: "Balance", numeric: true },
    ...BUCKETS.map((b) => ({
      key: b.key as SortKey,
      label: b.label,
      numeric: true,
    })),
  ];

  return (
    <div>
      <div className="scrollbar-thin overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b border-solar-200 text-left text-xs uppercase tracking-wide text-stone-500">
              {headers.map((h) => (
                <th
                  key={h.key}
                  className={`cursor-pointer select-none px-3 py-2.5 hover:text-solar-700 ${
                    h.numeric ? "text-right" : ""
                  }`}
                  onClick={() => toggleSort(h.key)}
                >
                  <span className="inline-flex items-center gap-1">
                    {h.label}
                    <ArrowUpDown
                      size={11}
                      className={sortKey === h.key ? "text-solar-600" : "opacity-30"}
                    />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {current.map((r) => (
              <tr
                key={`${r.company}-${r.account}`}
                className="border-b border-solar-50 hover:bg-solar-50/60"
              >
                <td className="px-3 py-2 font-medium text-stone-600">
                  {r.company.toUpperCase()}
                </td>
                <td className="px-3 py-2 text-stone-500">{r.account}</td>
                <td className="max-w-[260px] truncate px-3 py-2 font-medium">
                  {r.name}
                </td>
                <td className="px-3 py-2 text-right font-semibold">
                  {formatINR(r.balance)}
                </td>
                {BUCKETS.map((b) => (
                  <td
                    key={b.key}
                    className={`px-3 py-2 text-right tabular-nums ${
                      r[b.key] !== 0 ? "" : "text-stone-300"
                    }`}
                    style={r[b.key] !== 0 ? { color: b.color } : undefined}
                  >
                    {formatINR(r[b.key])}
                  </td>
                ))}
              </tr>
            ))}
            {current.length === 0 && (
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
        </table>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-stone-500">
        <span>
          {sorted.length.toLocaleString("en-IN")} customers · page {page + 1} of{" "}
          {pages}
        </span>
        <div className="flex gap-1">
          <button
            onClick={() => setPage(Math.max(0, page - 1))}
            disabled={page === 0}
            className="rounded-lg border border-solar-200 p-1.5 hover:bg-solar-50 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={() => setPage(Math.min(pages - 1, page + 1))}
            disabled={page >= pages - 1}
            className="rounded-lg border border-solar-200 p-1.5 hover:bg-solar-50 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
