import { NextRequest, NextResponse } from "next/server";
import { verifySession, SESSION_COOKIE } from "@/lib/session";
import {
  getParameterDate,
  listSnapshots,
  setParameterDate,
} from "@/lib/aging-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Profile settings: available snapshots + the display parameter date. */
export async function GET(req: NextRequest) {
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    snapshots: listSnapshots(),
    parameterDate: getParameterDate(),
  });
}

/** Set (or clear with null) the parameter date the app displays. */
export async function POST(req: NextRequest) {
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { parameterDate?: string | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const pd = body.parameterDate;
  if (pd !== null && (typeof pd !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(pd))) {
    return NextResponse.json(
      { error: "parameterDate must be YYYY-MM-DD or null" },
      { status: 400 }
    );
  }

  setParameterDate(pd);
  return NextResponse.json({
    ok: true,
    parameterDate: getParameterDate(),
    snapshots: listSnapshots(),
  });
}
