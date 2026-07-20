export interface AgingRow {
  asOf?: string; // Snapshot date (YYYY-MM-DD) — set when serving multi-month data
  company: string; // Entity Code (DATAAREAID)
  entityName: string; // Legal entity name (if available in staging)
  parkName: string; // Park name (if available in staging)
  account: string; // Cust Code (CUSTACCOUNT)
  name: string; // Cust Name
  balance: number;
  notDue: number; // "Current"
  b0_30: number;
  b31_60: number;
  b61_90: number;
  b91_180: number;
  b180p: number;
}

export type BucketKey = keyof Pick<
  AgingRow,
  "notDue" | "b0_30" | "b31_60" | "b61_90" | "b91_180" | "b180p"
>;

export interface Bucket {
  key: BucketKey;
  label: string;
  color: string;
}

/** Aging buckets, ordered oldest-money-last. Colors follow the Power BI report. */
export const BUCKETS: Bucket[] = [
  { key: "notDue", label: "Current", color: "#38bdf8" },
  { key: "b0_30", label: "0-30", color: "#075985" },
  { key: "b31_60", label: "31-60", color: "#fb923c" },
  { key: "b61_90", label: "61-90", color: "#7e22ce" },
  { key: "b91_180", label: "91-180", color: "#a78bfa" },
  { key: "b180p", label: "180+", color: "#e35d6a" },
];

export function rowTotal(r: AgingRow): number {
  return r.notDue + r.b0_30 + r.b31_60 + r.b61_90 + r.b91_180 + r.b180p;
}
