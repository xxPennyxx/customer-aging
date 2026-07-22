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

/**
 * Fetch the aging dataset from POWERBI.
 *
 * When `asOf` (YYYY-MM-DD) is given, only rows whose AGINGDATE matches
 * that date are returned; a date the source holds no data for yields an
 * empty result (the caller then refuses to save a snapshot). Without a
 * date, the full dataset is returned.
 */
export async function fetchAging(asOf?: string): Promise<AgingRow[]> {
  const pool = await getPool();
  const cols = await getColumns(pool);

  // Entity name column varies by environment — detect it if present on
  // CustAgingStaging. When it is absent (common in some environments),
  // the entity name is resolved from FPELSPVParkRelationshipStaging
  // (LEGALENTITYNAME) via the same legal-entity-code join used for the
  // park name, so the field is never left blank.
  const entityCol = pickColumn(cols, [
    "ENTITYNAME",
    "ENTITY_NAME",
    "LEGALENTITYNAME",
    "LEGAL_ENTITY_NAME",
    "COMPANYNAME",
    "ENTITY",
  ]);

  // Prefer the aging table's own entity-name column when it exists and is
  // non-empty; otherwise fall back to the joined LEGALENTITYNAME.
  const entityExpr = entityCol
    ? `COALESCE(NULLIF(LTRIM(RTRIM(a.[${entityCol}])), ''), p.LEGALENTITYName)`
    : `p.LEGALENTITYName`;

  // Park name = DESCRIPTION and entity name = LEGALENTITYNAME from
  // FPELSPVParkRelationshipStaging, joined on the aging row's legal
  // entity code (DATAAREAID = LEGALENTITYCODE). The staging table can
  // hold multiple execution batches, so only the latest row per legal
  // entity code is used.
  const query = `
    SELECT
      a.DATAAREAID,
      a.CUSTACCOUNT,
      a.CustName,
      ${entityExpr} AS [EntityName],
      p.DESCRIPTION AS [ParkName],
      a.sumofamountduemst AS [BalAsondate],
      a.AGINGPERIOD1 AS [NotDue],
      a.AGINGPERIOD2 AS [0-30],
      a.AGINGPERIOD3 AS [31-60],
      a.AGINGPERIOD4 AS [61-90],
      a.AGINGPERIOD5 AS [91-180],
      a.AGINGPERIOD6 AS [180+]
    FROM CustAgingStaging a
    LEFT JOIN (
      SELECT
        LEGALENTITYCODE,
        LEGALENTITYName,
        DESCRIPTION,
        ROW_NUMBER() OVER (
          PARTITION BY LEGALENTITYCODE
          ORDER BY EXECUTIONID DESC
        ) AS rn
      FROM FPELSPVParkRelationshipStaging
    ) p
      ON p.rn = 1
     AND UPPER(LTRIM(RTRIM(p.LEGALENTITYCODE))) =
         UPPER(LTRIM(RTRIM(a.DATAAREAID)))
    ${asOf ? "WHERE CONVERT(date, a.AGINGDATE) = @asOf" : ""}
    ORDER BY 1, 2
  `;

  const request = pool.request();
  if (asOf) request.input("asOf", sql.Date, asOf);
  const result = await request.query(query);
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

/** One SPV ↔ park mapping row. */
export interface ParkRelation {
  legalEntityCode: string; // LEGALENTITYCODE
  legalEntityName: string; // LEGALENTITYName
  parkName: string; // DESCRIPTION
}

/**
 * SPV → park relationships from FPELSPVParkRelationshipStaging.
 *
 * Logical query:
 *   SELECT LEGALENTITYCODE, LEGALENTITYName, DESCRIPTION [Parkname]
 *   FROM FPELSPVParkRelationshipStaging ORDER BY LEGALENTITYCODE
 *
 * The staging table can hold several execution batches, so only the
 * latest row per legal entity code (highest EXECUTIONID) is returned —
 * matching how the aging query resolves park names.
 */
export async function fetchParks(): Promise<ParkRelation[]> {
  const pool = await getPool();
  const query = `
    SELECT LEGALENTITYCODE, LEGALENTITYName, [Parkname]
    FROM (
      SELECT
        LEGALENTITYCODE,
        LEGALENTITYName,
        DESCRIPTION AS [Parkname],
        ROW_NUMBER() OVER (
          PARTITION BY LEGALENTITYCODE
          ORDER BY EXECUTIONID DESC
        ) AS rn
      FROM FPELSPVParkRelationshipStaging
    ) t
    WHERE t.rn = 1
    ORDER BY LEGALENTITYCODE
  `;
  const result = await pool.request().query(query);
  return result.recordset.map((r: Record<string, unknown>) => ({
    legalEntityCode: String(r.LEGALENTITYCODE ?? "").trim(),
    legalEntityName: String(r.LEGALENTITYName ?? "").trim(),
    parkName: String(r.Parkname ?? "").trim(),
  }));
}
