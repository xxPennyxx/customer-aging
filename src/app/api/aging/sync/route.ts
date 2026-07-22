import { NextRequest, NextResponse } from "next/server";
import { fetchAging } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteSnapshot, listSnapshots, saveSnapshot, toYmd } from "@/lib/aging-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Manual update trigger — run on the last date of every month.
 * Pulls the full aging dataset from the POWERBI SQL Server (BYOD) and
 * stores it in agingappDB under the given as-of date (default: today),
 * replacing any existing data for that date. Admin only (the control
 * lives under Administration → Data).
 */
export async function POST(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;

  let asOf = toYmd(new Date());
  try {
    const body = await req.json();
    if (typeof body?.asOf === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.asOf)) {
      asOf = body.asOf;
    }
  } catch {
    // no body — use today
  }

  try {
    const rows = await fetchAging(asOf);
    if (rows.length === 0) {
      return NextResponse.json(
        {
          error:
            `No aging data found in POWERBI for ${asOf}. ` +
            `The snapshot was not saved — pick a date the source actually holds (normally a month-end).`,
        },
        { status: 422 }
      );
    }
    const snapshot = saveSnapshot(asOf, rows);
    return NextResponse.json({ ok: true, snapshot });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    console.error("[api/aging/sync]", message);
    return NextResponse.json(
      { error: `Could not sync from POWERBI: ${message}` },
      { status: 502 }
    );
  }
}

/**
 * Delete a stored snapshot by its as-of date (YYYY-MM-DD). Admin only.
 * The date is taken from the ?asOf= query param or the JSON body.
 */
export async function DELETE(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;

  let asOf = req.nextUrl.searchParams.get("asOf") ?? "";
  if (!asOf) {
    try {
      const body = await req.json();
      if (typeof body?.asOf === "string") asOf = body.asOf;
    } catch {
      // no body
    }
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) {
    return NextResponse.json(
      { error: "A valid as-of date (YYYY-MM-DD) is required" },
      { status: 400 }
    );
  }

  try {
    const deleted = deleteSnapshot(asOf);
    if (!deleted) {
      return NextResponse.json(
        { error: `No snapshot found for ${asOf}` },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, asOf, snapshots: listSnapshots() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Delete failed";
    console.error("[api/aging/sync DELETE]", message);
    return NextResponse.json(
      { error: `Could not delete snapshot ${asOf}: ${message}` },
      { status: 500 }
    );
  }
}
