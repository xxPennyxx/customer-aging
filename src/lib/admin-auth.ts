import { NextRequest, NextResponse } from "next/server";
import { verifySession, SESSION_COOKIE, type Session } from "@/lib/session";
import { getUser, isAdmin, upsertUserLogin, type Role } from "@/lib/admin-store";

export interface AdminContext {
  session: Session;
  role: Role;
}

/** Resolve the caller's role, auto-registering session users not yet in the DB. */
export function resolveRole(session: Session): Role {
  const user =
    getUser(session.email) ?? upsertUserLogin(session.email, session.name);
  return user.role;
}

/**
 * Guard for /api/admin/* routes — requires a valid session with the
 * "admin" or "superadmin" role. Returns a NextResponse on failure.
 */
export function requireAdmin(
  req: NextRequest
): AdminContext | NextResponse {
  const session = verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const role = resolveRole(session);
  const user = getUser(session.email);
  if (user && !user.active) {
    return NextResponse.json(
      { error: "Your account has been deactivated" },
      { status: 403 }
    );
  }
  if (!isAdmin(session.email)) {
    return NextResponse.json(
      { error: "Admin access required" },
      { status: 403 }
    );
  }
  return { session, role };
}
