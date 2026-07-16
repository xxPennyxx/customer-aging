/** Indian-format currency helpers (₹, lakh/crore grouping). */

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const num = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatINR(value: number): string {
  return inr.format(value);
}

/** Plain Indian-grouped integer: 10,02,520 */
export function formatNum(value: number): string {
  return num.format(Math.round(value));
}

/** Value expressed in lakhs, Indian-grouped: 2,570 */
export function formatLakhs(value: number): string {
  return num.format(Math.round(value / 1_00_000));
}

/** Compact: ₹1.24 Cr / ₹36.5 L / ₹8,200 */
export function formatINRCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`;
  if (abs >= 1_00_000) return `${sign}₹${(abs / 1_00_000).toFixed(1)} L`;
  return inr.format(value);
}
