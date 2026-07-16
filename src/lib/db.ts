import sql from "mssql";

/** Cached SQL Server connection pool (survives hot reloads in dev). */
const globalForDb = globalThis as unknown as {
  mssqlPool?: Promise<sql.ConnectionPool>;
  agingCols?: Set<string>;
};

import type { AgingRow } from "@/lib/types";

export function getPool(): Promise<sql.ConnectionPool> {
  if (!globalForDb.mssqlPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not set");
    }
    globalForDb.mssqlPool = new sql.ConnectionPool(connectionString)
      .connect()
      .catch((err) => {
        globalForDb.mssqlPool = undefined;
        throw err;
      });
  }
  return globalForDb.mssqlPool;
}

/** Column names present on CustAgingStaging (upper-cased), cached. */
async function getColumns(pool: sql.ConnectionPool): Promise<Set<string>> {
  if (!globalForDb.agingCols) {
    const r = await pool
      .request()
      .query(
        "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'CustAgingStaging'"
      );
    globalForDb.agingCols = new Set(
      r.recordset.map((x: { COLUMN_NAME: string }) =>
        x.COLUMN_NAME.toUpperCase()
      )
    );
  }
  return globalForDb.agingCols;
}

function pickColumn(cols: Set<string>, candidates: string[]): string | null {
  return candidates.find((c) => cols.has(c.toUpperCase())) ?? null;
}

export async function fetchAging(): Promise<AgingRow[]> {
  const pool = await getPool();
  const cols = await getColumns(pool);

  // Entity name / park name columns vary by environment — detect them.
  const entityCol = pickColumn(cols, [
    "ENTITYNAME",
    "ENTITY_NAME",
    "LEGALENTITYNAME",
    "LEGAL_ENTITY_NAME",
    "COMPANYNAME",
    "ENTITY",
  ]);
  const parkCol = pickColumn(cols, [
    "PARKNAME",
    "PARK_NAME",
    "PARK",
    "SITENAME",
    "SITE_NAME",
  ]);

  const query = `
    SELECT
      DATAAREAID,
      CUSTACCOUNT,
      CustName,
      ${entityCol ? `[${entityCol}] AS [EntityName],` : ""}
      ${parkCol ? `[${parkCol}] AS [ParkName],` : ""}
      sumofamountduemst AS [BalAsondate],
      AGINGPERIOD1 AS [NotDue],
      AGINGPERIOD2 AS [0-30],
      AGINGPERIOD3 AS [31-60],
      AGINGPERIOD4 AS [61-90],
      AGINGPERIOD5 AS [91-180],
      AGINGPERIOD6 AS [180+]
    FROM CustAgingStaging
    ORDER BY 1, 2
  `;

  const result = await pool.request().query(query);
  return result.recordset.map((r: Record<string, unknown>) => ({
    company: String(r.DATAAREAID ?? "").trim(),
    entityName: String(r.EntityName ?? "").trim(),
    parkName: String(r.ParkName ?? "").trim(),
    account: String(r.CUSTACCOUNT ?? "").trim(),
    name: String(r.CustName ?? "").trim(),
    balance: num(r.BalAsondate),
    notDue: num(r.NotDue),
    b0_30: num(r["0-30"]),
    b31_60: num(r["31-60"]),
    b61_90: num(r["61-90"]),
    b91_180: num(r["91-180"]),
    b180p: num(r["180+"]),
  }));
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
