import { NextRequest, NextResponse } from "next/server";
import { fetchAging } from "@/lib/db";
import { verifySession, SESSION_COOKIE } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rows = await fetchAging();
    return NextResponse.json({
      rows,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Database query failed";
    console.error("[api/aging]", message);
    return NextResponse.json(
      { error: `Could not reach the aging database: ${message}` },
      { status: 502 }
    );
  }
}
