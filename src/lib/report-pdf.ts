import PDFDocument from "pdfkit";
import path from "path";
import fs from "fs";
import type { AgingRow } from "@/lib/types";
import { BUCKETS, rowTotal } from "@/lib/types";

/**
 * Generates the "Customer Aging Report as of <date>" PDF (landscape A4)
 * from a stored snapshot, and saves it under data/reports/ so email
 * history keeps a downloadable copy.
 */

export const REPORTS_DIR = path.join(process.cwd(), "data", "reports");

/** Fourth Partner Energy logo shown at the top-left of every page. */
const LOGO_PATH = path.join(process.cwd(), "public", "FPEL_logo.png");
const LOGO_W = 62; // points; height scales from the source aspect ratio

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

/** Value expressed in lakhs, Indian-grouped (matches the app UI). */
function lakhs(n: number): string {
  return inr(Math.round(n / 1_00_000));
}

/** Point on a circle; 0° is 12 o'clock, degrees run clockwise. */
function polar(
  cx: number,
  cy: number,
  radius: number,
  deg: number
): { x: number; y: number } {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
}

/** SVG path for a donut segment from a0° to a1° (clockwise). */
function donutSegmentPath(
  cx: number,
  cy: number,
  R: number,
  r: number,
  a0: number,
  a1: number
): string {
  const sweep = Math.min(a1 - a0, 359.99);
  const end = a0 + sweep;
  const large = sweep > 180 ? 1 : 0;
  const o0 = polar(cx, cy, R, a0);
  const o1 = polar(cx, cy, R, end);
  const i0 = polar(cx, cy, r, a0);
  const i1 = polar(cx, cy, r, end);
  return (
    `M ${o0.x} ${o0.y} ` +
    `A ${R} ${R} 0 ${large} 1 ${o1.x} ${o1.y} ` +
    `L ${i1.x} ${i1.y} ` +
    `A ${r} ${r} 0 ${large} 0 ${i0.x} ${i0.y} Z`
  );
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

  const drawHeader = (section?: string) => {
    // Fourth Partner Energy logo, top-left. Text is shifted right to clear it.
    let textX = MARGIN;
    if (fs.existsSync(LOGO_PATH)) {
      try {
        doc.image(LOGO_PATH, MARGIN, MARGIN, { width: LOGO_W });
        textX = MARGIN + LOGO_W + 12;
      } catch {
        /* fall back to no logo if the image can't be decoded */
      }
    }
    doc
      .font("Helvetica-Bold")
      .fontSize(14)
      .fillColor("#0c4a6e")
      .text("Fourth Partner Energy — Customer Aging Report", textX, MARGIN);
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#b45309")
      .text(
        `${section ? `${section} — ` : ""}as of ${fmtDmy(opts.asOf)}`,
        textX,
        MARGIN + 18
      );
    doc
      .fontSize(7)
      .fillColor("#78716c")
      .text(
        `Generated ${new Date().toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Asia/Kolkata",
        })} IST · All amounts in INR`,
        textX,
        MARGIN + 32
      );
    doc.y = MARGIN + 48;
  };

  /**
   * Page 1 — Aging Interval Summary, mirroring the app: KPI strip
   * (bucket cards + total, values in lakhs), bar chart and donut.
   */
  const drawIntervalSummary = () => {
    const data = BUCKETS.map((b) => ({
      label: b.label,
      color: b.color,
      value: opts.rows.reduce((s, r) => s + r[b.key], 0),
    }));
    const total = data.reduce((s, d) => s + d.value, 0);
    const contentW = pageW - MARGIN * 2;

    /* ---- KPI strip: 6 bucket cards + Total ---- */
    const cards = [...data, { label: "Total", color: "#44403c", value: total }];
    const gap = 8;
    const cardW = (contentW - gap * (cards.length - 1)) / cards.length;
    const cardH = 46;
    const stripY = MARGIN + 48;
    cards.forEach((c, i) => {
      const x = MARGIN + i * (cardW + gap);
      doc
        .roundedRect(x, stripY, cardW, cardH, 6)
        .fillAndStroke("#ffffff", "#e7e5e4");
      doc.rect(x, stripY + 6, 3, cardH - 12).fill(c.color);
      doc
        .font("Helvetica")
        .fontSize(7)
        .fillColor("#78716c")
        .text(c.label, x + 4, stripY + 9, {
          width: cardW - 8,
          align: "center",
          lineBreak: false,
        });
      doc
        .font("Helvetica-Bold")
        .fontSize(12)
        .fillColor("#1c1917")
        .text(lakhs(c.value), x + 4, stripY + 22, {
          width: cardW - 8,
          align: "center",
          lineBreak: false,
        });
    });
    doc
      .font("Helvetica")
      .fontSize(6.5)
      .fillColor("#a8a29e")
      .text("All figures in INR Lakhs", MARGIN, stripY + cardH + 5, {
        width: contentW,
        align: "right",
        lineBreak: false,
      });

    /* ---- Two chart panels ---- */
    const panelY = stripY + cardH + 18;
    const panelH = doc.page.height - MARGIN - panelY;
    const panelW = (contentW - 16) / 2;
    const drawPanel = (x: number, title: string) => {
      doc
        .roundedRect(x, panelY, panelW, panelH, 8)
        .fillAndStroke("#ffffff", "#e7e5e4");
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor("#44403c")
        .text(title, x + 14, panelY + 12, {
          width: panelW - 28,
          lineBreak: false,
        });
    };

    /* Bar chart (left panel) */
    const bx = MARGIN;
    drawPanel(bx, "Aging Summary in Lakhs");
    {
      const left = bx + 20;
      const right = bx + panelW - 20;
      const top = panelY + 52;
      const bottom = panelY + panelH - 34;
      const plotW = right - left;
      const slotW = plotW / data.length;
      const barW = Math.min(slotW * 0.6, 40);
      const maxV = Math.max(...data.map((d) => d.value), 1);
      // baseline
      doc
        .moveTo(left, bottom)
        .lineTo(right, bottom)
        .lineWidth(0.75)
        .strokeColor("#e7e5e4")
        .stroke();
      data.forEach((d, i) => {
        const h = (d.value / maxV) * (bottom - top);
        const x = left + i * slotW + (slotW - barW) / 2;
        const y = bottom - h;
        if (h > 0.5) doc.roundedRect(x, y, barW, h, 2).fill(d.color);
        doc
          .font("Helvetica")
          .fontSize(7)
          .fillColor("#44403c")
          .text(lakhs(d.value), left + i * slotW, y - 11, {
            width: slotW,
            align: "center",
            lineBreak: false,
          });
        doc
          .fontSize(7)
          .fillColor("#57534e")
          .text(d.label, left + i * slotW, bottom + 6, {
            width: slotW,
            align: "center",
            lineBreak: false,
          });
      });
    }

    /* Donut (right panel) */
    const dx = MARGIN + panelW + 16;
    drawPanel(dx, "Aging Summary in Lakhs");
    {
      const cx = dx + panelW / 2;
      const legendY = panelY + panelH - 22;
      const cy = panelY + 40 + (legendY - panelY - 52) / 2;
      const R = Math.min(96, (legendY - panelY - 64) / 2);
      const r = R * 0.66;
      const slices = data.filter((d) => d.value > 0);
      let a0 = 0;
      for (const d of slices) {
        const sweep = (d.value / (total || 1)) * 360;
        const a1 = a0 + sweep;
        doc
          .path(donutSegmentPath(cx, cy, R, r, a0, a1))
          .lineWidth(1.5)
          .fillAndStroke(d.color, "#ffffff");
        // Label line + "value (pct%)" at the slice's mid-angle
        if (sweep > 4) {
          const mid = (a0 + a1) / 2;
          const p1 = polar(cx, cy, R + 2, mid);
          const p2 = polar(cx, cy, R + 10, mid);
          doc
            .moveTo(p1.x, p1.y)
            .lineTo(p2.x, p2.y)
            .lineWidth(0.5)
            .strokeColor("#a8a29e")
            .stroke();
          const isRight = mid % 360 < 180;
          const pt = polar(cx, cy, R + 13, mid);
          const label = `${lakhs(d.value)} (${(
            (d.value / (total || 1)) *
            100
          ).toFixed(2)}%)`;
          doc
            .font("Helvetica")
            .fontSize(6.5)
            .fillColor("#44403c")
            .text(label, isRight ? pt.x : pt.x - 74, pt.y - 3, {
              width: 74,
              align: isRight ? "left" : "right",
              lineBreak: false,
            });
        }
        a0 = a1;
      }
      // Centre total
      doc
        .font("Helvetica-Bold")
        .fontSize(15)
        .fillColor("#1c1917")
        .text(lakhs(total), cx - 60, cy - 7, {
          width: 120,
          align: "center",
          lineBreak: false,
        });
      // Legend
      doc.font("Helvetica").fontSize(7);
      const items = slices.map((d) => ({
        ...d,
        w: 8 + doc.widthOfString(d.label) + 10,
      }));
      const legendW = items.reduce((s, i) => s + i.w, 0);
      let lx = cx - legendW / 2;
      for (const it of items) {
        doc.circle(lx + 3, legendY + 3, 3).fill(it.color);
        doc
          .fillColor("#57534e")
          .text(it.label, lx + 9, legendY, { lineBreak: false });
        lx += it.w;
      }
    }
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

  // Page 1 — Interval Summary (KPIs + charts, as in the app)
  drawHeader("Aging Interval Summary");
  drawIntervalSummary();

  // Page 2+ — Customer-wise aging table
  doc.addPage();
  doc.y = MARGIN;
  drawHeader("Customer Wise Aging");
  drawTableHead();
  const sorted = [...opts.rows].sort((a, b) => rowTotal(b) - rowTotal(a));
  sorted.forEach((r, i) => drawRow(r, i % 2 === 1));
  drawTotals(sorted);

  // Final page — Top 10 Aging Customers (by outstanding, values in lakhs).
  const drawTop10 = () => {
    const map = new Map<string, number>();
    for (const r of opts.rows) {
      const key = r.name || r.account;
      map.set(key, (map.get(key) ?? 0) + rowTotal(r));
    }
    const top = [...map.entries()]
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
    const grand = top.reduce((s, t) => s + t.total, 0);

    const t10Cols = [
      { key: "rank", label: "#", width: 34, align: "left" as const },
      {
        key: "name",
        label: "Customer Name",
        width: 360,
        align: "left" as const,
      },
      {
        key: "total",
        label: "Total (In Lakhs)",
        width: 120,
        align: "right" as const,
      },
    ];
    const t10W = t10Cols.reduce((s, c) => s + c.width, 0);
    const t10X = (pageW - t10W) / 2;

    // Header bar
    let hy = doc.y;
    doc.rect(t10X, hy, t10W, ROW_H + 2).fill("#0c4a6e");
    let hx = t10X;
    doc.font("Helvetica-Bold").fontSize(8).fillColor("#ffffff");
    for (const c of t10Cols) {
      doc.text(c.label, hx + 4, hy + 4, {
        width: c.width - 8,
        align: c.align,
        lineBreak: false,
      });
      hx += c.width;
    }
    doc.y = hy + ROW_H + 2;

    // Rows
    top.forEach((t, i) => {
      const y = doc.y;
      if (i % 2 === 1) doc.rect(t10X, y, t10W, ROW_H).fill("#f5f5f4");
      const vals: Record<string, string> = {
        rank: String(i + 1),
        name: t.name,
        total: lakhs(t.total),
      };
      let x = t10X;
      doc.font("Helvetica").fontSize(8).fillColor("#1c1917");
      for (const c of t10Cols) {
        doc.text(vals[c.key] ?? "", x + 4, y + 4, {
          width: c.width - 8,
          align: c.align,
          lineBreak: false,
          ellipsis: true,
        });
        x += c.width;
      }
      doc.y = y + ROW_H;
    });

    // Total row
    const ty = doc.y;
    doc.rect(t10X, ty, t10W, ROW_H + 2).fill("#fde68a");
    const totals: Record<string, string> = {
      rank: "",
      name: "Total",
      total: lakhs(grand),
    };
    let tx = t10X;
    doc.font("Helvetica-Bold").fontSize(8).fillColor("#78350f");
    for (const c of t10Cols) {
      doc.text(totals[c.key] ?? "", tx + 4, ty + 4, {
        width: c.width - 8,
        align: c.align,
        lineBreak: false,
      });
      tx += c.width;
    }
    doc.y = ty + ROW_H + 2;

    doc
      .font("Helvetica")
      .fontSize(6.5)
      .fillColor("#a8a29e")
      .text("All figures in INR Lakhs", t10X, doc.y + 5, {
        width: t10W,
        align: "right",
        lineBreak: false,
      });
  };

  doc.addPage();
  doc.y = MARGIN;
  drawHeader("Top 10 Aging Customers");
  drawTop10();

  doc.end();

  return { filePath, fileName, buffer };
}
