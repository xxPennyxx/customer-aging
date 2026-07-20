import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  listUsers,
  setUserActive,
  setUserRole,
  SUPER_ADMIN_EMAIL,
} from "@/lib/admin-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** List all users connected to the application. Admin only. */
export async function GET(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;
  return NextResponse.json({
    users: listUsers(),
    superAdmin: SUPER_ADMIN_EMAIL,
  });
}

/**
 * Change a user's role ({ email, role }) or activate/deactivate an
 * account ({ email, active }). Permission rules are enforced in the
 * store based on the caller's role. Admin only.
 */
export async function PATCH(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;

  let body: { email?: string; role?: string; active?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.email) {
    return NextResponse.json({ error: "Provide email" }, { status: 400 });
  }

  try {
    if (typeof body.active === "boolean") {
      const user = setUserActive(ctx.session.email, body.email, body.active);
      return NextResponse.json({ ok: true, user, users: listUsers() });
    }
    if (body.role === "admin" || body.role === "user") {
      const user = setUserRole(ctx.session.email, body.email, body.role);
      return NextResponse.json({ ok: true, user, users: listUsers() });
    }
    return NextResponse.json(
      { error: "Provide role ('admin' | 'user') or active (boolean)" },
      { status: 400 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Update failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
