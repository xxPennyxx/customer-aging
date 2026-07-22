"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  Sun,
  LogOut,
  AlertTriangle,
  ChevronDown,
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
  Network,
} from "lucide-react";
import type { AgingRow } from "@/lib/types";
import IntervalSummary from "@/components/reports/IntervalSummary";
import AgingSummaryTable from "@/components/reports/AgingSummaryTable";
import Top10Customers from "@/components/reports/Top10Customers";
import ParkWiseSummary from "@/components/reports/ParkWiseSummary";
import CustomerEntityTable from "@/components/reports/CustomerEntityTable";
import ProfilePage from "@/components/ProfilePage";
import SpvParkRelationship from "@/components/SpvParkRelationship";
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
  | "spvpark"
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
    id: "spvpark",
    label: "SPV Park Relationship",
    title: "SPV Park Relationship",
    icon: <Network size={15} />,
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

/** Pages without the report header (as-of months, slicers). */
const UTILITY_PAGES: PageId[] = ["spvpark", "profile", "admin"];

/** ISO timestamp → "22-07-2026 10:47 IST" (Indian Standard Time). */
function fmtIstDateTime(iso: string): string {
  const s = new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  });
  // en-GB gives "22/07/2026, 10:47" — normalise to "22-07-2026 10:47".
  return `${s.replace(",", "").replace(/\//g, "-")} IST`;
}

/** "2026-04" → "April 2026" */
function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export default function Dashboard({ userEmail, userName }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<AgingRow[] | null>(null);
  const [asOfList, setAsOfList] = useState<string[]>([]);
  const [syncedAtList, setSyncedAtList] = useState<string[]>([]);
  const [monthsSel, setMonthsSel] = useState<string[]>([]);
  const [monthOptions, setMonthOptions] = useState<string[]>([]);
  const [asOfSaving, setAsOfSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState<PageId>("interval");
  const [navOpen, setNavOpen] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [myRole, setMyRole] = useState<"superadmin" | "admin" | "user">(
    "user"
  );

  // Slicers (multi-select; empty selection = All)
  const [entityCodesSel, setEntityCodesSel] = useState<string[]>([]);
  const [entityNamesSel, setEntityNamesSel] = useState<string[]>([]);
  const [customersSel, setCustomersSel] = useState<string[]>([]);
  const [parkNamesSel, setParkNamesSel] = useState<string[]>([]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [res, profRes] = await Promise.all([
        fetch("/api/aging", { cache: "no-store" }),
        fetch("/api/aging/profile", { cache: "no-store" }),
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load data");
      setRows(data.rows);
      setAsOfList(data.asOfList ?? (data.asOf ? [data.asOf] : []));
      setSyncedAtList(
        data.syncedAtList ?? (data.syncedAt ? [data.syncedAt] : [])
      );
      if (profRes.ok) {
        const prof = await profRes.json();
        setMonthsSel(prof.months ?? []);
        const months = [
          ...new Set(
            ((prof.snapshots ?? []) as { asOf: string }[]).map((s) =>
              s.asOf.slice(0, 7)
            )
          ),
        ].sort((a, b) => b.localeCompare(a));
        setMonthOptions(months);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }

  /** Set (or clear with []) the selected months and reload the data. */
  async function applyMonths(months: string[]) {
    setMonthsSel(months); // instant UI feedback
    setAsOfSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/aging/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ months: months.length > 0 ? months : null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to set months");
      setMonthsSel(data.months ?? []);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to set months");
    } finally {
      setAsOfSaving(false);
    }
  }

  useEffect(() => {
    load();
    // Role check — the Administration menu is only shown to admins.
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setIsAdmin(d.role === "admin" || d.role === "superadmin");
        setMyRole(d.role ?? "user");
      })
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

    // Cascading slicers: each slicer's available options are derived from
    // the rows that satisfy the OTHER slicers' selections (its own
    // selection is ignored). So picking an entity code narrows the
    // customer / park / entity-name options to that entity — and vice
    // versa. An empty selection means "All".
    const matches = (
      r: AgingRow,
      opts: {
        code?: boolean;
        name?: boolean;
        cust?: boolean;
        park?: boolean;
      }
    ) =>
      (opts.code || entityCodesSel.length === 0 ||
        entityCodesSel.includes(r.company.toUpperCase())) &&
      (opts.name || entityNamesSel.length === 0 ||
        entityNamesSel.includes(r.entityName)) &&
      (opts.cust || customersSel.length === 0 ||
        customersSel.includes(r.account)) &&
      (opts.park || parkNamesSel.length === 0 ||
        parkNamesSel.includes(r.parkName));

    const all = rows ?? [];
    // Customers list (one entry per code, searchable by name or code),
    // built from rows filtered by every slicer except the customer one.
    const custMap = new Map<string, string>();
    for (const r of all) {
      if (r.account && matches(r, { cust: true }) && !custMap.has(r.account)) {
        custMap.set(r.account, r.name);
      }
    }
    const customers = [...custMap.entries()]
      .map(([account, name]) => ({
        value: account,
        label: name ? `${name} (${account})` : account,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));

    return {
      entityCodes: uniq(
        all.filter((r) => matches(r, { code: true })).map((r) =>
          r.company.toUpperCase()
        )
      ),
      entityNames: uniq(
        all.filter((r) => matches(r, { name: true })).map((r) => r.entityName)
      ),
      customers,
      parkNames: uniq(
        all.filter((r) => matches(r, { park: true })).map((r) => r.parkName)
      ),
    };
  }, [rows, entityCodesSel, entityNamesSel, customersSel, parkNamesSel]);

  const filtered = useMemo(() => {
    if (!rows) return [];
    return rows.filter(
      (r) =>
        (entityCodesSel.length === 0 ||
          entityCodesSel.includes(r.company.toUpperCase())) &&
        (entityNamesSel.length === 0 ||
          entityNamesSel.includes(r.entityName)) &&
        (customersSel.length === 0 || customersSel.includes(r.account)) &&
        (parkNamesSel.length === 0 || parkNamesSel.includes(r.parkName))
    );
  }, [rows, entityCodesSel, entityNamesSel, customersSel, parkNamesSel]);

  const activePage = PAGES.find((p) => p.id === page)!;

  // Snapshot as-of date(s) (YYYY-MM-DD from agingappDB) → DD/MM/YY list
  const asOnLabel = asOfList
    .map((d) => {
      const [y, m, day] = d.split("-").map(Number);
      return new Date(y, m - 1, day).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
      });
    })
    .join(", ");

  // Sync date(s) of the displayed snapshot(s), in IST.
  const syncLabel = [...new Set(syncedAtList)]
    .map(fmtIstDateTime)
    .join(", ");

  // As-of date used for export filenames (the latest displayed snapshot).
  const reportAsOf = asOfList[asOfList.length - 1] ?? "";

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
              {!UTILITY_PAGES.includes(page) && asOnLabel && (
                <span className="ml-2 font-semibold text-solar-600">
                  as of {asOnLabel}
                </span>
              )}
            </h1>
            {!UTILITY_PAGES.includes(page) && (
              <span className="flex items-center gap-1.5">
                <MultiSelect
                  label="Aging as of (Month)"
                  allLabel="Latest"
                  options={monthOptions.map((m) => ({
                    value: m,
                    label: monthLabel(m),
                  }))}
                  selected={monthsSel}
                  onChange={applyMonths}
                  disabled={asOfSaving || loading}
                  className="w-56"
                />
                {asOfSaving && (
                  <Loader2 size={13} className="animate-spin text-solar-500" />
                )}
              </span>
            )}
          </div>

          {!UTILITY_PAGES.includes(page) && syncLabel && (
            <p className="-mt-1 px-5 pb-1 text-[11px] text-stone-400">
              Sync date: <span className="font-medium text-stone-500">{syncLabel}</span>
            </p>
          )}

          {rows && !UTILITY_PAGES.includes(page) && (
            <div className="flex flex-wrap gap-2 px-5 pb-3">
              <MultiSelect
                label="Entity Code"
                options={distinct.entityCodes.map((v) => ({
                  value: v,
                  label: v,
                }))}
                selected={entityCodesSel}
                onChange={setEntityCodesSel}
                className="min-w-[150px] flex-1 sm:max-w-[220px]"
              />
              <MultiSelect
                label="Entity Name"
                options={distinct.entityNames.map((v) => ({
                  value: v,
                  label: v,
                }))}
                selected={entityNamesSel}
                onChange={setEntityNamesSel}
                className="min-w-[150px] flex-1 sm:max-w-[220px]"
              />
              <MultiSelect
                label="Customer (Name / Code)"
                options={distinct.customers}
                selected={customersSel}
                onChange={setCustomersSel}
                className="min-w-[190px] flex-1 sm:max-w-[280px]"
              />
              <MultiSelect
                label="Park Name"
                options={distinct.parkNames.map((v) => ({
                  value: v,
                  label: v,
                }))}
                selected={parkNamesSel}
                onChange={setParkNamesSel}
                className="min-w-[150px] flex-1 sm:max-w-[220px]"
              />
            </div>
          )}
        </header>

        <main className="space-y-6 px-5 py-5">
          {page === "spvpark" && <SpvParkRelationship />}
          {page === "profile" && <ProfilePage />}
          {page === "admin" && isAdmin && (
            <AdminPage
              currentEmail={userEmail}
              currentRole={myRole}
              onDataChanged={load}
            />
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
              {page === "aging" && (
                <AgingSummaryTable rows={filtered} asOf={reportAsOf} />
              )}
              {page === "top10" && (
                <Top10Customers rows={filtered} asOf={reportAsOf} />
              )}
              {page === "park" && (
                <ParkWiseSummary rows={filtered} asOf={reportAsOf} />
              )}
              {page === "entity" && (
                <CustomerEntityTable rows={filtered} asOf={reportAsOf} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

/**
 * Searchable multi-select dropdown slicer. An empty selection means
 * "All". Options are filtered as you type (name or code).
 */
function MultiSelect({
  label,
  options,
  selected,
  onChange,
  allLabel = "All",
  disabled = false,
  className = "",
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (v: string[]) => void;
  allLabel?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDocMouseDown(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, []);

  const visible = query
    ? options.filter((o) =>
        o.label.toLowerCase().includes(query.toLowerCase())
      )
    : options;

  const summary =
    selected.length === 0
      ? allLabel
      : selected.length === 1
        ? (options.find((o) => o.value === selected[0])?.label ?? "1 selected")
        : `${selected.length} selected`;

  function toggle(value: string) {
    onChange(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value]
    );
  }

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <button
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
        className="flex w-full flex-col gap-0.5 rounded-lg border border-solar-200 bg-white px-2.5 py-1.5 text-left shadow-sm disabled:opacity-50"
      >
        <span className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">
          {label}
        </span>
        <span className="flex w-full items-center justify-between gap-1 text-xs">
          <span className={`truncate ${selected.length > 0 ? "font-semibold text-solar-800" : ""}`}>
            {summary}
          </span>
          <ChevronDown
            size={12}
            className={`shrink-0 text-stone-400 transition-transform ${
              open ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 w-full min-w-[230px] rounded-lg border border-solar-200 bg-white p-2 shadow-lg">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search…"
            className="mb-1 w-full rounded-md border border-solar-200 px-2 py-1 text-xs outline-none focus:border-solar-400"
          />
          <div className="flex items-center justify-between px-1 pb-1 text-[10px]">
            <button
              onClick={() => onChange([])}
              className="font-semibold text-solar-700 hover:underline"
            >
              Clear ({allLabel})
            </button>
            <span className="text-stone-400">{selected.length} selected</span>
          </div>
          <ul className="scrollbar-thin max-h-56 overflow-auto">
            {visible.map((o) => (
              <li key={o.value}>
                <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-solar-50">
                  <input
                    type="checkbox"
                    checked={selected.includes(o.value)}
                    onChange={() => toggle(o.value)}
                    className="accent-solar-500"
                  />
                  <span className="truncate">{o.label}</span>
                </label>
              </li>
            ))}
            {visible.length === 0 && (
              <li className="px-1.5 py-3 text-center text-[11px] text-stone-400">
                No matches
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
