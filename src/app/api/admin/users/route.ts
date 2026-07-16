import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import {
  listUsers,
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

/** Change a user's role between "admin" and "user". Admin only. */
export async function PATCH(req: NextRequest) {
  const ctx = requireAdmin(req);
  if (ctx instanceof NextResponse) return ctx;

  let body: { email?: string; role?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.email || (body.role !== "admin" && body.role !== "user")) {
    return NextResponse.json(
      { error: "Provide email and role ('admin' | 'user')" },
      { status: 400 }
    );
  }
  if (body.email.toLowerCase() === ctx.session.email.toLowerCase()) {
    return NextResponse.json(
      { error: "You cannot change your own role" },
      { status: 400 }
    );
  }

  try {
    const user = setUserRole(body.email, body.role);
    return NextResponse.json({ ok: true, user, users: listUsers() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Role change failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
