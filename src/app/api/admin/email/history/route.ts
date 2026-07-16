import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { listEmailHistory } from "@/lib/admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Full email history (newest first). Admin only. */
export async function GET(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;
  return NextResponse.json({ history: listEmailHistory() });
}
