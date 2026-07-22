import * as XLSX from "xlsx";

export type CellValue = string | number;

/**
 * Build a single-sheet .xlsx from a header row + data rows and trigger a
 * browser download. Numeric cells are written as real numbers so Excel
 * can sum/sort them; text cells stay text.
 */
export function exportSheet(opts: {
  fileName: string; // e.g. "Aging_Summary_2026-06-30.xlsx"
  sheetName: string; // Excel limits sheet names to 31 chars
  headers: string[];
  rows: CellValue[][];
}): void {
  const aoa: CellValue[][] = [opts.headers, ...opts.rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Reasonable column widths from the longest value in each column.
  ws["!cols"] = opts.headers.map((h, i) => {
    const maxLen = Math.max(
      h.length,
      ...opts.rows.map((r) => String(r[i] ?? "").length)
    );
    return { wch: Math.min(Math.max(maxLen + 2, 10), 48) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, opts.sheetName.slice(0, 31));
  XLSX.writeFile(wb, opts.fileName);
}

/** Filename-safe token from an as-of date (or "latest" when absent). */
export function fileTag(asOf?: string): string {
  return asOf && /^\d{4}-\d{2}-\d{2}$/.test(asOf) ? asOf : "latest";
}
