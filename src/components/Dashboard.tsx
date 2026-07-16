"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  Sun,
  LogOut,
  RefreshCw,
  AlertTriangle,
  Clock,
  Loader2,
  LayoutGrid,
  Table2,
  BarChart3,
  Trees,
  Building2,
  ChevronsLeft,
  ChevronsRight,
  UserCircle2,
  ShieldCheck,
} from "lucide-react";
import type { AgingRow } from "@/lib/types";
import IntervalSummary from "@/components/reports/IntervalSummary";
import AgingSummaryTable from "@/components/reports/AgingSummaryTable";
import Top10Customers from "@/components/reports/Top10Customers";
import ParkWiseSummary from "@/components/reports/ParkWiseSummary";
import CustomerEntityTable from "@/components/reports/CustomerEntityTable";
import ProfilePage from "@/components/ProfilePage";
import AdminPage from "@/components/AdminPage";

interface Props {
  userEmail: string;
  userName: string;
}

type PageId =
  | "interval"
  | "aging"
  | "top10"
  | "park"
  | "entity"
  | "profile"
  | "admin";

const PAGES: { id: PageId; label: string; title: string; icon: React.ReactNode }[] = [
  {
    id: "interval",
    label: "Interval Summary",
    title: "Aging Interval Summary",
    icon: <LayoutGrid size={15} />,
  },
  {
    id: "aging",
    label: "Aging Summary",
    title: "Aging Summary",
    icon: <Table2 size={15} />,
  },
  {
    id: "top10",
    label: "Top 10 Aging Customers",
    title: "Top 10 Aging Customers",
    icon: <BarChart3 size={15} />,
  },
  {
    id: "park",
    label: "Park Wise Summary",
    title: "Park Wise Summary",
    icon: <Trees size={15} />,
  },
  {
    id: "entity",
    label: "Customer Wise Aging Legal Entity",
    title: "Customer Wise Aging Legal Entity",
    icon: <Building2 size={15} />,
  },
  {
    id: "profile",
    label: "Profile",
    title: "Profile",
    icon: <UserCircle2 size={15} />,
  },
  {
    id: "admin",
    label: "Administration",
    title: "Administration",
    icon: <ShieldCheck size={15} />,
  },
];

/** Pages without the report header (as-of date, slicers, refresh). */
const UTILITY_PAGES: PageId[] = ["profile", "admin"];

const ALL = "all";

export default function Dashboard({ userEmail, userName }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<AgingRow[] | null>(null);
  const [asOf, setAsOf] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState<PageId>("interval");
  const [navOpen, setNavOpen] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  // Slicers (match the Power BI report)
  const [entityCode, setEntityCode] = useState(ALL);
  const [entityName, setEntityName] = useState(ALL);
  const [custName, setCustName] = useState(ALL);
  const [custCode, setCustCode] = useState(ALL);
  const [parkName, setParkName] = useState(ALL);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/aging", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load data");
      setRows(data.rows);
      setAsOf(data.asOf);
      setSyncedAt(data.syncedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // Role check — the Administration menu is only shown to admins.
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setIsAdmin(d.role === "admin" || d.role === "superadmin"))
      .catch(() => setIsAdmin(false));
  }, []);

  useGSAP(
    () => {
      if (!rows) return;
      gsap.from(".dash-card", {
        y: 20,
        opacity: 0,
        duration: 0.5,
        stagger: 0.06,
        ease: "power3.out",
      });
    },
    { scope: container, dependencies: [rows !== null, page] }
  );

  const distinct = useMemo(() => {
    const uniq = (vals: string[]) =>
      [...new Set(vals.filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return {
      entityCodes: uniq(rows?.map((r) => r.company.toUpperCase()) ?? []),
      entityNames: uniq(rows?.map((r) => r.entityName) ?? []),
      custNames: uniq(rows?.map((r) => r.name) ?? []),
      custCodes: uniq(rows?.map((r) => r.account) ?? []),
      parkNames: uniq(rows?.map((r) => r.parkName) ?? []),
    };
  }, [rows]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    return rows.filter(
      (r) =>
        (entityCode === ALL || r.company.toUpperCase() === entityCode) &&
        (entityName === ALL || r.entityName === entityName) &&
        (custName === ALL || r.name === custName) &&
        (custCode === ALL || r.account === custCode) &&
        (parkName === ALL || r.parkName === parkName)
    );
  }, [rows, entityCode, entityName, custName, custCode, parkName]);

  const activePage = PAGES.find((p) => p.id === page)!;

  // Snapshot as-of date (YYYY-MM-DD from agingappDB) → DD/MM/YY
  const asOnDate = asOf
    ? (() => {
        const [y, m, d] = asOf.split("-").map(Number);
        return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "2-digit",
          year: "2-digit",
        });
      })()
    : "";

  function logout() {
    // Full navigation (not fetch): the route clears the app cookie and
    // redirects through Microsoft's logout so the account picker appears
    // on the next sign-in instead of silently reusing the same account.
    window.location.href = "/api/auth/logout";
  }

  return (
    <div ref={container} className="flex min-h-screen">
      {/* Sidebar */}
      <aside
        className={`sticky top-0 z-30 flex h-screen shrink-0 flex-col border-r border-solar-100 bg-white transition-all ${
          navOpen ? "w-64" : "w-14"
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-solar-100 px-3 py-3">
          {navOpen && (
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-solar-400 text-white shadow-sun">
                <Sun size={17} />
              </span>
              <div>
                <p className="text-xs font-semibold leading-tight">
                  Customer Aging
                </p>
                <p className="text-[10px] text-stone-400">
                  Fourth Partner Energy
                </p>
              </div>
            </div>
          )}
          <button
            onClick={() => setNavOpen(!navOpen)}
            className="rounded-lg border border-solar-200 p-1.5 text-stone-500 hover:bg-solar-50"
            aria-label={navOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {navOpen ? <ChevronsLeft size={14} /> : <ChevronsRight size={14} />}
          </button>
        </div>

        {navOpen && (
          <p className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Pages
          </p>
        )}
        <nav className="flex-1 space-y-0.5 px-2 pt-1">
          {PAGES.filter((p) => p.id !== "admin" || isAdmin).map((p) => {
            const active = p.id === page;
            return (
              <button
                key={p.id}
                onClick={() => setPage(p.id)}
                title={p.label}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition ${
                  active
                    ? "border-l-2 border-solar-500 bg-solar-50 font-semibold text-solar-900"
                    : "text-stone-600 hover:bg-solar-50/60"
                }`}
              >
                <span className={active ? "text-solar-600" : "text-stone-400"}>
                  {p.icon}
                </span>
                {navOpen && <span className="truncate">{p.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-solar-100 p-3">
          {navOpen && (
            <div className="mb-2">
              <p className="truncate text-xs font-medium">{userName}</p>
              <p className="truncate text-[11px] text-stone-400">{userEmail}</p>
            </div>
          )}
          <button
            onClick={logout}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-solar-200 px-2 py-1.5 text-xs text-stone-500 hover:bg-solar-50 hover:text-solar-800"
          >
            <LogOut size={13} />
            {navOpen && "Sign out"}
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="min-w-0 flex-1">
        {/* Header with title + slicers */}
        <header className="sticky top-0 z-20 border-b border-solar-100 bg-white/85 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
            <h1 className="mr-auto text-base font-bold text-daylight-700 md:text-lg">
              {activePage.title}
              {!UTILITY_PAGES.includes(page) && asOnDate && (
                <span className="ml-2 font-semibold text-solar-600">
                  as of {asOnDate}
                </span>
              )}
            </h1>
            {!UTILITY_PAGES.includes(page) && syncedAt && (
              <span
                className="hidden items-center gap-1 text-[11px] text-stone-400 lg:flex"
                title="When this snapshot was last updated from POWERBI"
              >
                <Clock size={12} />
                Updated{" "}
                {new Date(syncedAt).toLocaleString("en-IN", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}
            {!UTILITY_PAGES.includes(page) && (
              <button
                onClick={load}
                disabled={loading}
                className="flex items-center gap-1.5 rounded-lg border border-solar-200 px-3 py-1.5 text-xs font-medium text-solar-800 hover:bg-solar-50 disabled:opacity-50"
              >
                <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
            )}
          </div>

          {rows && !UTILITY_PAGES.includes(page) && (
            <div className="flex flex-wrap gap-2 px-5 pb-3">
              <Slicer
                label="Entity Code"
                value={entityCode}
                onChange={setEntityCode}
                options={distinct.entityCodes}
              />
              <Slicer
                label="Entity Name"
                value={entityName}
                onChange={setEntityName}
                options={distinct.entityNames}
              />
              <Slicer
                label="Cust Name"
                value={custName}
                onChange={setCustName}
                options={distinct.custNames}
              />
              <Slicer
                label="Cust Code"
                value={custCode}
                onChange={setCustCode}
                options={distinct.custCodes}
              />
              <Slicer
                label="Park Name"
                value={parkName}
                onChange={setParkName}
                options={distinct.parkNames}
              />
            </div>
          )}
        </header>

        <main className="space-y-6 px-5 py-5">
          {page === "profile" && <ProfilePage onDataChanged={load} />}
          {page === "admin" && isAdmin && (
            <AdminPage currentEmail={userEmail} />
          )}
          {!UTILITY_PAGES.includes(page) && loading && !rows && (
            <div className="card flex items-center justify-center gap-3 p-16 text-stone-500">
              <Loader2 className="animate-spin text-solar-500" />
              Loading aging data…
            </div>
          )}
          {!UTILITY_PAGES.includes(page) && error && (
            <div className="card flex items-start gap-3 border-red-100 bg-red-50/80 p-5 text-sm text-red-800">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">Could not load aging data</p>
                <p className="mt-1 text-red-700/80">{error}</p>
              </div>
            </div>
          )}

          {rows && !UTILITY_PAGES.includes(page) && (
            <>
              {page === "interval" && <IntervalSummary rows={filtered} />}
              {page === "aging" && <AgingSummaryTable rows={filtered} />}
              {page === "top10" && <Top10Customers rows={filtered} />}
              {page === "park" && <ParkWiseSummary rows={filtered} />}
              {page === "entity" && <CustomerEntityTable rows={filtered} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function Slicer({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <label className="flex min-w-[150px] flex-1 flex-col gap-0.5 rounded-lg border border-solar-200 bg-white px-2.5 py-1.5 shadow-sm sm:max-w-[220px]">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full truncate bg-transparent text-xs outline-none"
      >
        <option value="all">All</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
