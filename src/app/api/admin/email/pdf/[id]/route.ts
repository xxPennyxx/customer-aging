import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { requireAdmin } from "@/lib/admin-auth";
import { getEmailLogEntry } from "@/lib/admin-store";
import { REPORTS_DIR } from "@/lib/report-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Download the stored report PDF for an email history entry. Admin only. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;

  const { id } = await params;
  const entry = getEmailLogEntry(Number(id));
  if (!entry?.pdfFile) {
    return NextResponse.json({ error: "PDF not found" }, { status: 404 });
  }

  // basename() prevents any path traversal via stored values.
  const filePath = path.join(REPORTS_DIR, path.basename(entry.pdfFile));
  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: "PDF file no longer exists on disk" },
      { status: 404 }
    );
  }

  const buf = fs.readFileSync(filePath);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Customer-Aging-Report-${entry.asOf}.pdf"`,
    },
  });
}
