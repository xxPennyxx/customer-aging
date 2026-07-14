"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  Sun,
  LogOut,
  RefreshCw,
  Search,
  Wallet,
  AlertTriangle,
  Users,
  Clock,
  Loader2,
  PieChart as PieIcon,
  BarChart3,
} from "lucide-react";
import { BUCKETS, type AgingRow } from "@/lib/types";
import { formatINRCompact } from "@/lib/format";
import AgingPie from "@/components/AgingPie";
import AgingBar from "@/components/AgingBar";
import DataTable from "@/components/DataTable";

interface Props {
  userEmail: string;
  userName: string;
}

export default function Dashboard({ userEmail, userName }: Props) {
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<AgingRow[] | null>(null);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState("all");
  const [search, setSearch] = useState("");

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/aging", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load data");
      setRows(data.rows);
      setFetchedAt(data.fetchedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  useGSAP(
    () => {
      if (!rows) return;
      gsap.from(".dash-card", {
        y: 28,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: "power3.out",
      });
    },
    { scope: container, dependencies: [rows !== null] }
  );

  const companies = useMemo(
    () =>
      rows
        ? [...new Set(rows.map((r) => r.company.toUpperCase()))].sort()
        : [],
    [rows]
  );

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (company === "all" || r.company.toUpperCase() === company) &&
        (!q ||
          r.name.toLowerCase().includes(q) ||
          r.account.toLowerCase().includes(q))
    );
  }, [rows, company, search]);

  const totals = useMemo(() => {
    const balance = filtered.reduce((s, r) => s + r.balance, 0);
    const overdue = filtered.reduce(
      (s, r) => s + r.b0_30 + r.b31_60 + r.b61_90 + r.b91_180 + r.b180p,
      0
    );
    const critical = filtered.reduce((s, r) => s + r.b91_180 + r.b180p, 0);
    return { balance, overdue, critical, customers: filtered.length };
  }, [filtered]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div ref={container} className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-solar-100 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-solar-400 text-white shadow-sun">
              <Sun size={20} />
            </span>
            <div>
              <h1 className="text-sm font-semibold leading-tight">
                Customer Aging
              </h1>
              <p className="text-[11px] text-stone-500">
                Fourth Partner Energy
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {fetchedAt && (
              <span className="hidden items-center gap-1 text-[11px] text-stone-400 sm:flex">
                <Clock size={12} />
                {new Date(fetchedAt).toLocaleString("en-IN", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}
            <button
              onClick={load}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-lg border border-solar-200 px-3 py-1.5 text-xs font-medium text-solar-800 hover:bg-solar-50 disabled:opacity-50"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
            <div className="hidden text-right sm:block">
              <p className="text-xs font-medium">{userName}</p>
              <p className="text-[11px] text-stone-400">{userEmail}</p>
            </div>
            <button
              onClick={logout}
              className="rounded-lg border border-solar-200 p-2 text-stone-500 hover:bg-solar-50 hover:text-solar-800"
              aria-label="Sign out"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {/* Loading / error states */}
        {loading && !rows && (
          <div className="card flex items-center justify-center gap-3 p-16 text-stone-500">
            <Loader2 className="animate-spin text-solar-500" />
            Fetching aging data from POWERBI…
          </div>
        )}
        {error && (
          <div className="card flex items-start gap-3 border-red-100 bg-red-50/80 p-5 text-sm text-red-800">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">Could not load aging data</p>
              <p className="mt-1 text-red-700/80">{error}</p>
            </div>
          </div>
        )}

        {rows && (
          <>
            {/* Filters */}
            <div className="dash-card flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search customer or account…"
                  className="w-72 rounded-xl border border-solar-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-solar-400 focus:ring-2 focus:ring-solar-200"
                />
              </div>
              <select
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="rounded-xl border border-solar-200 bg-white px-3 py-2 text-sm outline-none focus:border-solar-400"
              >
                <option value="all">All companies</option>
                {companies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* KPI cards */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Kpi
                icon={<Wallet size={18} />}
                label="Balance as on date"
                value={formatINRCompact(totals.balance)}
                tone="text-daylight-700"
              />
              <Kpi
                icon={<Clock size={18} />}
                label="Total overdue"
                value={formatINRCompact(totals.overdue)}
                tone="text-solar-700"
              />
              <Kpi
                icon={<AlertTriangle size={18} />}
                label="Critical (91+ days)"
                value={formatINRCompact(totals.critical)}
                tone="text-red-700"
              />
              <Kpi
                icon={<Users size={18} />}
                label="Customers"
                value={totals.customers.toLocaleString("en-IN")}
                tone="text-stone-700"
              />
            </div>

            {/* Charts */}
            <div className="grid gap-6 lg:grid-cols-5">
              <section className="dash-card card p-5 lg:col-span-2">
                <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-700">
                  <PieIcon size={15} className="text-solar-600" />
                  Outstanding by aging bucket
                </h2>
                <AgingPie rows={filtered} />
              </section>
              <section className="dash-card card p-5 lg:col-span-3">
                <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-stone-700">
                  <BarChart3 size={15} className="text-solar-600" />
                  Top 10 customers by outstanding (stacked by bucket)
                </h2>
                <AgingBar rows={filtered} />
              </section>
            </div>

            {/* Table */}
            <section className="dash-card card p-5">
              <h2 className="mb-3 text-sm font-semibold text-stone-700">
                Customer-wise aging detail
              </h2>
              <DataTable rows={filtered} />
            </section>
          </>
        )}
      </main>
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div className="dash-card card p-4">
      <div className={`mb-2 flex items-center gap-2 text-xs text-stone-500`}>
        <span className={tone}>{icon}</span>
        {label}
      </div>
      <p className={`text-xl font-bold tracking-tight ${tone}`}>{value}</p>
    </div>
  );
}
