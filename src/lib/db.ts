import sql from "mssql";

/** Cached SQL Server connection pool (survives hot reloads in dev). */
const globalForDb = globalThis as unknown as {
  mssqlPool?: Promise<sql.ConnectionPool>;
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

const AGING_QUERY = `
  SELECT
    DATAAREAID,
    CUSTACCOUNT,
    CustName,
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

export async function fetchAging(): Promise<AgingRow[]> {
  const pool = await getPool();
  const result = await pool.request().query(AGING_QUERY);
  return result.recordset.map((r: Record<string, unknown>) => ({
    company: String(r.DATAAREAID ?? "").trim(),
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
