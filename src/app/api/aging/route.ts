import { NextRequest, NextResponse } from "next/server";
import { fetchAging } from "@/lib/db";
import { verifySession, SESSION_COOKIE } from "@/lib/session";
import {
  getParameterMonths,
  getRows,
  lastMonthEnd,
  listSnapshots,
  resolveSnapshot,
  saveSnapshot,
  snapshotsForMonths,
  type SnapshotInfo,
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
    const months = getParameterMonths();

    // First run: seed agingappDB from POWERBI as of the last month-end.
    if (listSnapshots().length === 0) {
      const rows = await fetchAging();
      saveSnapshot(lastMonthEnd(), rows);
    }

    // Selected months → the latest snapshot within each month;
    // no selection → the latest snapshot overall.
    let snapshots: SnapshotInfo[];
    if (months.length > 0) {
      snapshots = snapshotsForMonths(months);
    } else {
      const latest = resolveSnapshot(null);
      snapshots = latest ? [latest] : [];
    }

    if (snapshots.length === 0) {
      return NextResponse.json(
        {
          error:
            "No snapshot available for the selected month(s). Run an update from the Profile page or pick different months.",
        },
        { status: 404 }
      );
    }

    // Rows from every selected snapshot, tagged with their as-of date.
    const rows = snapshots.flatMap((s) =>
      getRows(s.asOf).map((r) => ({ ...r, asOf: s.asOf }))
    );

    return NextResponse.json({
      rows,
      asOf: snapshots[snapshots.length - 1].asOf,
      asOfList: snapshots.map((s) => s.asOf),
      syncedAt: snapshots[snapshots.length - 1].syncedAt,
      syncedAtList: snapshots.map((s) => s.syncedAt),
      months,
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
