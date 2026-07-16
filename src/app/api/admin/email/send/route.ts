import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { getTemplate, logEmail } from "@/lib/admin-store";
import { getRows, resolveSnapshot } from "@/lib/aging-store";
import { generateAgingReportPdf } from "@/lib/report-pdf";
import { sendMail, splitAddresses } from "@/lib/graph";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function fmtDmy(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}-${m}-${y}`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Send an aging report email (Graph, from MAIL_SENDER_UPN) with the
 * report PDF attached, and record it in the email history — the PDF is
 * kept on disk so it stays downloadable from the history table.
 *
 * Body: { templateId?, subject?, body?, to, cc?, bcc?, asOf }
 * "{{asOf}}" in the subject/body is replaced with the as-of date (DD-MM-YYYY).
 */
export async function POST(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;

  let body: {
    templateId?: number;
    subject?: string;
    body?: string;
    to?: string;
    cc?: string;
    bcc?: string;
    asOf?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const to = splitAddresses(body.to);
  if (to.length === 0) {
    return NextResponse.json(
      { error: "At least one valid 'To' address is required" },
      { status: 400 }
    );
  }
  if (!body.asOf || !/^\d{4}-\d{2}-\d{2}$/.test(body.asOf)) {
    return NextResponse.json(
      { error: "A valid as-of date (YYYY-MM-DD) is required" },
      { status: 400 }
    );
  }

  // Template (if chosen) provides subject/body; explicit values override.
  const template = body.templateId ? getTemplate(body.templateId) : null;
  if (body.templateId && !template) {
    return NextResponse.json({ error: "Template not found" }, { status: 404 });
  }
  const rawSubject = body.subject?.trim() || template?.subject;
  const rawBody = body.body?.trim() || template?.body;
  if (!rawSubject || !rawBody) {
    return NextResponse.json(
      { error: "Subject and body are required (or pick a template)" },
      { status: 400 }
    );
  }

  // Resolve the snapshot for the requested as-of date.
  const snapshot = resolveSnapshot(body.asOf);
  if (!snapshot) {
    return NextResponse.json(
      {
        error: `No stored snapshot on or before ${fmtDmy(
          body.asOf
        )} — run an update from the Profile page first.`,
      },
      { status: 404 }
    );
  }

  const asOfLabel = fmtDmy(snapshot.asOf);
  const subject = rawSubject.replaceAll("{{asOf}}", asOfLabel);
  const bodyText = rawBody.replaceAll("{{asOf}}", asOfLabel);
  const bodyHtml = escapeHtml(bodyText).replace(/\n/g, "<br/>");

  // Generate the report PDF and keep it for the history table.
  const rows = getRows(snapshot.asOf);
  const pdf = generateAgingReportPdf({ rows, asOf: snapshot.asOf });
  const pdfBuffer = await pdf.buffer;

  const cc = splitAddresses(body.cc);
  const bcc = splitAddresses(body.bcc);

  let status: "sent" | "failed" = "sent";
  let error: string | null = null;
  try {
    await sendMail({
      to,
      cc,
      bcc,
      subject,
      bodyHtml,
      attachment: {
        filename: `Customer-Aging-Report-${asOfLabel}.pdf`,
        contentBase64: pdfBuffer.toString("base64"),
      },
    });
  } catch (err) {
    status = "failed";
    error = err instanceof Error ? err.message : "Send failed";
    console.error("[api/admin/email/send]", error);
  }

  const entry = logEmail({
    templateName: template?.name ?? null,
    toAddr: to.join(", "),
    cc: cc.join(", ") || null,
    bcc: bcc.join(", ") || null,
    subject,
    body: bodyText,
    asOf: snapshot.asOf,
    pdfFile: pdf.fileName,
    status,
    error,
    sentBy: ctx.session.email,
  });

  return NextResponse.json(
    { ok: status === "sent", entry },
    { status: status === "sent" ? 200 : 502 }
  );
}
