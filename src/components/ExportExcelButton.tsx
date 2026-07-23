"use client";

import { FileSpreadsheet } from "lucide-react";
import { exportSheet, type CellValue } from "@/lib/excel";

/**
 * Small "Export to Excel" button. The caller supplies the sheet's header
 * row and data rows (numbers stay numbers so Excel can total them).
 */
export default function ExportExcelButton({
  fileName,
  sheetName,
  headers,
  rows,
  asOf,
  disabled,
}: {
  fileName: string;
  sheetName: string;
  headers: string[];
  rows: CellValue[][];
  asOf?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => exportSheet({ fileName, sheetName, headers, rows, asOf })}
      disabled={disabled || rows.length === 0}
      title="Export this table to an Excel (.xlsx) file"
      className="inline-flex items-center gap-1.5 rounded-lg border border-solar-200 bg-white px-3 py-1.5 text-xs font-semibold text-solar-800 shadow-sm hover:bg-solar-50 disabled:opacity-50"
    >
      <FileSpreadsheet size={14} />
      Export to Excel
    </button>
  );
}
