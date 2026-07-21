import { NextRequest, NextResponse } from "next/server";
import { fetchParks } from "@/lib/db";
import { verifySession, SESSION_COOKIE } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * SPV ↔ park relationships from the POWERBI SQL Server
 * (FPELSPVParkRelationshipStaging). Read live — this is small reference
 * data and is not part of the dated aging snapshot store. Any signed-in
 * user may read it.
 */
export async function GET(req: NextRequest) {
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const parks = await fetchParks();
    return NextResponse.json({ parks });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Database query failed";
    console.error("[api/parks]", message);
    return NextResponse.json(
      { error: `Could not load park relationships: ${message}` },
      { status: 502 }
    );
  }
}
