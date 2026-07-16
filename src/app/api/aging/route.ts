import { NextRequest, NextResponse } from "next/server";
import { fetchAging } from "@/lib/db";
import { verifySession, SESSION_COOKIE } from "@/lib/session";
import {
  getParameterDate,
  getRows,
  lastMonthEnd,
  listSnapshots,
  resolveSnapshot,
  saveSnapshot,
} from "@/lib/aging-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Serves aging data from the local agingappDB snapshot store.
 * The POWERBI server is only contacted by POST /api/aging/sync —
 * or once here, to seed an empty store with a snapshot dated as of
 * the last month-end.
 */
export async function GET(req: NextRequest) {
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const parameterDate = getParameterDate();
    let snapshot = resolveSnapshot(parameterDate);

    // First run: seed agingappDB from POWERBI as of the last month-end.
    if (!snapshot && listSnapshots().length === 0) {
      const rows = await fetchAging();
      snapshot = saveSnapshot(lastMonthEnd(), rows);
      snapshot = resolveSnapshot(parameterDate) ?? snapshot;
    }

    if (!snapshot) {
      return NextResponse.json(
        {
          error:
            "No snapshot available for the selected date. Run an update from the Profile page.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      rows: getRows(snapshot.asOf),
      asOf: snapshot.asOf,
      syncedAt: snapshot.syncedAt,
      parameterDate,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Database query failed";
    console.error("[api/aging]", message);
    return NextResponse.json(
      { error: `Could not load aging data: ${message}` },
      { status: 502 }
    );
  }
}
