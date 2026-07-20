import { NextRequest, NextResponse } from "next/server";
import { verifySession, SESSION_COOKIE } from "@/lib/session";
import {
  getParameterMonths,
  listSnapshots,
  setParameterMonths,
} from "@/lib/aging-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Profile settings: available snapshots + the selected display months. */
export async function GET(req: NextRequest) {
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    snapshots: listSnapshots(),
    months: getParameterMonths(),
  });
}

/** Set (or clear with null/[]) the months the app displays. */
export async function POST(req: NextRequest) {
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { months?: string[] | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const months = body.months;
  if (
    months !== null &&
    months !== undefined &&
    (!Array.isArray(months) ||
      months.some((m) => typeof m !== "string" || !/^\d{4}-\d{2}$/.test(m)))
  ) {
    return NextResponse.json(
      { error: "months must be an array of YYYY-MM strings, or null" },
      { status: 400 }
    );
  }

  setParameterMonths(months ?? null);
  return NextResponse.json({
    ok: true,
    months: getParameterMonths(),
    snapshots: listSnapshots(),
  });
}
