import PDFDocument from "pdfkit";
import path from "path";
import fs from "fs";
import type { AgingRow } from "@/lib/types";
import { rowTotal } from "@/lib/types";

/**
 * Generates the "Customer Aging Report as of <date>" PDF (landscape A4)
 * from a stored snapshot, and saves it under data/reports/ so email
 * history keeps a downloadable copy.
 */

export const REPORTS_DIR = path.join(process.cwd(), "data", "reports");

const COLS = [
  { key: "company", label: "Entity", width: 55, align: "left" as const },
  { key: "account", label: "Cust Code", width: 70, align: "left" as const },
  { key: "name", label: "Customer Name", width: 190, align: "left" as const },
  { key: "parkName", label: "Park", width: 90, align: "left" as const },
  { key: "balance", label: "Balance", width: 62, align: "right" as const },
  { key: "notDue", label: "Current", width: 62, align: "right" as const },
  { key: "b0_30", label: "0-30", width: 55, align: "right" as const },
  { key: "b31_60", label: "31-60", width: 55, align: "right" as const },
  { key: "b61_90", label: "61-90", width: 55, align: "right" as const },
  { key: "b91_180", label: "91-180", width: 55, align: "right" as const },
  { key: "b180p", label: "180+", width: 55, align: "right" as const },
];

const MARGIN = 30;
const ROW_H = 14;

function inr(n: number): string {
  return n.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

function fmtDmy(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}-${m}-${y}`;
}

export function generateAgingReportPdf(opts: {
  rows: AgingRow[];
  asOf: string; // YYYY-MM-DD
}): { filePath: string; fileName: string; buffer: Promise<Buffer> } {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const fileName = `aging-report-asof-${opts.asOf}-${Date.now()}.pdf`;
  const filePath = path.join(REPORTS_DIR, fileName);

  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: MARGIN,
    info: { Title: `Customer Aging Report as of ${fmtDmy(opts.asOf)}` },
  });

  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const buffer = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => {
      const buf = Buffer.concat(chunks);
      fs.writeFileSync(filePath, buf);
      resolve(buf);
    });
    doc.on("error", reject);
  });

  const pageW = doc.page.width;
  const tableW = COLS.reduce((s, c) => s + c.width, 0);
  const tableX = (pageW - tableW) / 2;

  const drawHeader = () => {
    doc
      .font("Helvetica-Bold")
      .fontSize(14)
      .fillColor("#0c4a6e")
      .text("Fourth Partner Energy — Customer Aging Report", MARGIN, MARGIN);
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#b45309")
      .text(`as of ${fmtDmy(opts.asOf)}`, MARGIN, MARGIN + 18);
    doc
      .fontSize(7)
      .fillColor("#78716c")
      .text(
        `Generated ${new Date().toLocaleString("en-IN")} · All amounts in INR`,
        MARGIN,
        MARGIN + 32
      );
    doc.y = MARGIN + 48;
  };

  const drawTableHead = () => {
    const y = doc.y;
    doc.rect(tableX, y, tableW, ROW_H + 2).fill("#0c4a6e");
    let x = tableX;
    doc.font("Helvetica-Bold").fontSize(7).fillColor("#ffffff");
    for (const c of COLS) {
      doc.text(c.label, x + 3, y + 4, {
        width: c.width - 6,
        align: c.align,
        lineBreak: false,
      });
      x += c.width;
    }
    doc.y = y + ROW_H + 2;
  };

  const ensureSpace = (needed: number) => {
    if (doc.y + needed > doc.page.height - MARGIN) {
      doc.addPage();
      doc.y = MARGIN;
      drawTableHead();
    }
  };

  const drawRow = (r: AgingRow, zebra: boolean) => {
    ensureSpace(ROW_H);
    const y = doc.y;
    if (zebra) doc.rect(tableX, y, tableW, ROW_H).fill("#f5f5f4");
    let x = tableX;
    doc.font("Helvetica").fontSize(6.5).fillColor("#1c1917");
    const vals: Record<string, string> = {
      company: r.company.toUpperCase(),
      account: r.account,
      name: r.name,
      parkName: r.parkName,
      balance: inr(r.balance),
      notDue: inr(r.notDue),
      b0_30: inr(r.b0_30),
      b31_60: inr(r.b31_60),
      b61_90: inr(r.b61_90),
      b91_180: inr(r.b91_180),
      b180p: inr(r.b180p),
    };
    for (const c of COLS) {
      doc.text(vals[c.key] ?? "", x + 3, y + 3.5, {
        width: c.width - 6,
        align: c.align,
        lineBreak: false,
        ellipsis: true,
      });
      x += c.width;
    }
    doc.y = y + ROW_H;
  };

  const drawTotals = (rows: AgingRow[]) => {
    ensureSpace(ROW_H + 4);
    const y = doc.y;
    doc.rect(tableX, y, tableW, ROW_H + 2).fill("#fde68a");
    const sum = (f: (r: AgingRow) => number) =>
      rows.reduce((s, r) => s + f(r), 0);
    const vals: Record<string, string> = {
      company: "TOTAL",
      account: "",
      name: `${rows.length} customers`,
      parkName: "",
      balance: inr(sum((r) => r.balance)),
      notDue: inr(sum((r) => r.notDue)),
      b0_30: inr(sum((r) => r.b0_30)),
      b31_60: inr(sum((r) => r.b31_60)),
      b61_90: inr(sum((r) => r.b61_90)),
      b91_180: inr(sum((r) => r.b91_180)),
      b180p: inr(sum((r) => r.b180p)),
    };
    let x = tableX;
    doc.font("Helvetica-Bold").fontSize(7).fillColor("#78350f");
    for (const c of COLS) {
      doc.text(vals[c.key] ?? "", x + 3, y + 4, {
        width: c.width - 6,
        align: c.align,
        lineBreak: false,
      });
      x += c.width;
    }
    doc.y = y + ROW_H + 2;
  };

  drawHeader();
  drawTableHead();
  const sorted = [...opts.rows].sort((a, b) => rowTotal(b) - rowTotal(a));
  sorted.forEach((r, i) => drawRow(r, i % 2 === 1));
  drawTotals(sorted);
  doc.end();

  return { filePath, fileName, buffer };
}
