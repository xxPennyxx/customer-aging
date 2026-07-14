export interface AgingRow {
  company: string;
  account: string;
  name: string;
  balance: number;
  notDue: number;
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

/** Aging buckets, ordered oldest-money-last, colored cool → hot. */
export const BUCKETS: Bucket[] = [
  { key: "notDue", label: "Not Due", color: "#0ea5e9" },
  { key: "b0_30", label: "0–30 days", color: "#22c55e" },
  { key: "b31_60", label: "31–60 days", color: "#fbbf24" },
  { key: "b61_90", label: "61–90 days", color: "#f97316" },
  { key: "b91_180", label: "91–180 days", color: "#ef4444" },
  { key: "b180p", label: "180+ days", color: "#991b1b" },
];
