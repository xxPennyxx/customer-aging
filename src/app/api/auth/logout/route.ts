import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";
import { oauthConfigured } from "@/lib/oauth";

export const runtime = "nodejs";

function clearSession(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

/**
 * GET /api/auth/logout
 * Full sign-out: clears the app session cookie AND ends the Microsoft
 * web session (front-channel logout), so the next sign-in shows the
 * account picker instead of silently reusing the previous account.
 */
export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;

  // Without Azure SSO (dev mode) there is no Microsoft session to end.
  if (!oauthConfigured()) {
    return clearSession(NextResponse.redirect(new URL("/", origin)));
  }

  const msLogout = new URL(
    `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID}/oauth2/v2.0/logout`
  );
  // Register this URI under "Front-channel logout / post-logout redirect"
  // in the Azure app registration so Microsoft returns to the app.
  msLogout.searchParams.set("post_logout_redirect_uri", `${origin}/`);

  return clearSession(NextResponse.redirect(msLogout));
}

/**
 * POST /api/auth/logout
 * App-only sign-out (kept for compatibility): clears the app session
 * cookie without ending the Microsoft session.
 */
export async function POST() {
  return clearSession(NextResponse.json({ ok: true }));
}
