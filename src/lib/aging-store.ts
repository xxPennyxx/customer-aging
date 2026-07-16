import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import type { AgingRow } from "@/lib/types";

/**
 * agingappDB — local SQLite store for the Customer Aging app.
 *
 * Aging data is pulled from the POWERBI SQL Server (BYOD) and stored here
 * as dated snapshots. The UI always reads from this store, never live.
 * Each sync stores rows under an "as of" date (normally the last date of
 * the month); re-syncing the same date replaces that date's data. Older
 * snapshot dates are retained so the app can show aging as of a past date
 * chosen on the Profile page.
 */
let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (db) return db;
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  db = new Database(path.join(dir, "agingapp.db"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS snapshots (
      as_of     TEXT PRIMARY KEY,   -- YYYY-MM-DD
      synced_at TEXT NOT NULL,      -- ISO timestamp of the sync
      row_count INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS aging_rows (
      as_of       TEXT NOT NULL,
      company     TEXT,
      entity_name TEXT,
      park_name   TEXT,
      account     TEXT,
      name        TEXT,
      balance     REAL,
      not_due     REAL,
      b0_30       REAL,
      b31_60      REAL,
      b61_90      REAL,
      b91_180     REAL,
      b180p       REAL
    );
    CREATE INDEX IF NOT EXISTS idx_aging_rows_as_of ON aging_rows(as_of);
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT
    );
  `);
  return db;
}

export interface SnapshotInfo {
  asOf: string; // YYYY-MM-DD
  syncedAt: string; // ISO
  rowCount: number;
}

/** Store a snapshot, replacing any existing data for the same as-of date. */
export function saveSnapshot(asOf: string, rows: AgingRow[]): SnapshotInfo {
  const d = getDb();
  const syncedAt = new Date().toISOString();
  const insert = d.prepare(`
    INSERT INTO aging_rows
      (as_of, company, entity_name, park_name, account, name,
       balance, not_due, b0_30, b31_60, b61_90, b91_180, b180p)
    VALUES
      (@asOf, @company, @entityName, @parkName, @account, @name,
       @balance, @notDue, @b0_30, @b31_60, @b61_90, @b91_180, @b180p)
  `);
  d.transaction(() => {
    d.prepare(`DELETE FROM aging_rows WHERE as_of = ?`).run(asOf);
    for (const r of rows) insert.run({ asOf, ...r });
    d.prepare(
      `INSERT INTO snapshots (as_of, synced_at, row_count)
       VALUES (@asOf, @syncedAt, @rowCount)
       ON CONFLICT(as_of) DO UPDATE SET
         synced_at = @syncedAt, row_count = @rowCount`
    ).run({ asOf, syncedAt, rowCount: rows.length });
  })();
  return { asOf, syncedAt, rowCount: rows.length };
}

export function listSnapshots(): SnapshotInfo[] {
  return getDb()
    .prepare(
      `SELECT as_of AS asOf, synced_at AS syncedAt, row_count AS rowCount
       FROM snapshots ORDER BY as_of DESC`
    )
    .all() as SnapshotInfo[];
}

export function getSnapshot(asOf: string): SnapshotInfo | null {
  return (
    (getDb()
      .prepare(
        `SELECT as_of AS asOf, synced_at AS syncedAt, row_count AS rowCount
         FROM snapshots WHERE as_of = ?`
      )
      .get(asOf) as SnapshotInfo | undefined) ?? null
  );
}

/**
 * Resolve the snapshot to display: the latest snapshot on or before the
 * requested date (if given), otherwise the latest snapshot overall.
 */
export function resolveSnapshot(requested?: string | null): SnapshotInfo | null {
  const d = getDb();
  const row = requested
    ? d
        .prepare(
          `SELECT as_of AS asOf, synced_at AS syncedAt, row_count AS rowCount
           FROM snapshots WHERE as_of <= ? ORDER BY as_of DESC LIMIT 1`
        )
        .get(requested)
    : d
        .prepare(
          `SELECT as_of AS asOf, synced_at AS syncedAt, row_count AS rowCount
           FROM snapshots ORDER BY as_of DESC LIMIT 1`
        )
        .get();
  return (row as SnapshotInfo | undefined) ?? null;
}

export function getRows(asOf: string): AgingRow[] {
  const rows = getDb()
    .prepare(
      `SELECT company, entity_name AS entityName, park_name AS parkName,
              account, name, balance, not_due AS notDue,
              b0_30, b31_60, b61_90, b91_180, b180p
       FROM aging_rows WHERE as_of = ? ORDER BY company, account`
    )
    .all(asOf) as Record<string, unknown>[];
  return rows.map((r) => ({
    company: String(r.company ?? ""),
    entityName: String(r.entityName ?? ""),
    parkName: String(r.parkName ?? ""),
    account: String(r.account ?? ""),
    name: String(r.name ?? ""),
    balance: Number(r.balance) || 0,
    notDue: Number(r.notDue) || 0,
    b0_30: Number(r.b0_30) || 0,
    b31_60: Number(r.b31_60) || 0,
    b61_90: Number(r.b61_90) || 0,
    b91_180: Number(r.b91_180) || 0,
    b180p: Number(r.b180p) || 0,
  }));
}

const PARAMETER_DATE_KEY = "parameter_date";

/** Profile parameter date (YYYY-MM-DD) — which as-of date the app displays. */
export function getParameterDate(): string | null {
  const row = getDb()
    .prepare(`SELECT value FROM settings WHERE key = ?`)
    .get(PARAMETER_DATE_KEY) as { value: string | null } | undefined;
  return row?.value ?? null;
}

export function setParameterDate(date: string | null): void {
  const d = getDb();
  if (date === null) {
    d.prepare(`DELETE FROM settings WHERE key = ?`).run(PARAMETER_DATE_KEY);
  } else {
    d.prepare(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    ).run(PARAMETER_DATE_KEY, date);
  }
}

/** Last date of the previous month (e.g. 2026-06-30 when today is 2026-07-16). */
export function lastMonthEnd(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), 0);
  return toYmd(d);
}

/** Last date of the current month — used when syncing on month-end day. */
export function currentMonthEnd(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return toYmd(d);
}

export function toYmd(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}
