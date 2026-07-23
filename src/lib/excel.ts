import * as XLSX from "xlsx-js-style";

export type CellValue = string | number;

/** Format a YYYY-MM-DD as DD-MM-YYYY; pass through anything else unchanged. */
function fmtDmy(asOf?: string): string {
  if (asOf && /^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
    const [y, m, d] = asOf.split("-");
    return `${d}-${m}-${y}`;
  }
  return "latest";
}

/** IST timestamp for the "Report generated" line. */
function generatedStamp(): string {
  return `${new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  })} IST`;
}

/**
 * Build a single-sheet .xlsx from a header row + data rows and trigger a
 * browser download. Numeric cells are written as real numbers so Excel
 * can sum/sort them; text cells stay text.
 *
 * The sheet opens with two title lines — "Customer Aging As Of <date>"
 * and the report-generated timestamp — followed by a blank spacer row,
 * then the bolded header row and the data.
 */
export function exportSheet(opts: {
  fileName: string; // e.g. "Aging_Summary_2026-06-30.xlsx"
  sheetName: string; // Excel limits sheet names to 31 chars
  headers: string[];
  rows: CellValue[][];
  asOf?: string; // YYYY-MM-DD; used for the title line
}): void {
  const ncols = opts.headers.length;
  const titleText = `Customer Aging As Of ${fmtDmy(opts.asOf)}`;
  const generatedText = `Report generated: ${generatedStamp()}`;

  // Layout: row 0 title, row 1 generated-date, row 2 blank, row 3 headers, data below.
  const HEADER_ROW = 3;
  const aoa: CellValue[][] = [
    [titleText],
    [generatedText],
    [],
    opts.headers,
    ...opts.rows,
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Merge the two title lines across the full table width so they read cleanly.
  if (ncols > 1) {
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: ncols - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: ncols - 1 } },
    ];
  }

  // Style the title, generated-date and header cells.
  const titleCell = ws["A1"];
  if (titleCell)
    titleCell.s = {
      font: { bold: true, sz: 14, color: { rgb: "0C4A6E" } },
    };
  const genCell = ws["A2"];
  if (genCell)
    genCell.s = { font: { italic: true, sz: 10, color: { rgb: "78716C" } } };

  for (let c = 0; c < ncols; c++) {
    const ref = XLSX.utils.encode_cell({ r: HEADER_ROW, c });
    const cell = ws[ref];
    if (cell)
      cell.s = {
        font: { bold: true },
        alignment: { vertical: "center" },
      };
  }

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
