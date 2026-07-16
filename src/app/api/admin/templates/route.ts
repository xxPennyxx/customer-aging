import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  deleteTemplate,
  listTemplates,
  saveTemplate,
} from "@/lib/admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** List email templates. Admin only. */
export async function GET(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;
  return NextResponse.json({ templates: listTemplates() });
}

/** Create or update (by name) an email template. Admin only. */
export async function POST(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;

  let body: { name?: string; subject?: string; body?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const name = body.name?.trim();
  const subject = body.subject?.trim();
  const content = body.body?.trim();
  if (!name || !subject || !content) {
    return NextResponse.json(
      { error: "Template name, subject and body are all required" },
      { status: 400 }
    );
  }

  const template = saveTemplate({
    name,
    subject,
    body: content,
    createdBy: ctx.session.email,
  });
  return NextResponse.json({ ok: true, template, templates: listTemplates() });
}

/** Delete a template by ?id=. Admin only. */
export async function DELETE(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;

  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Invalid template id" }, { status: 400 });
  }
  deleteTemplate(id);
  return NextResponse.json({ ok: true, templates: listTemplates() });
}
