import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { signSession, SESSION_COOKIE } from "@/lib/session";
import { recordLogin } from "@/lib/access-store";
import { upsertUserLogin } from "@/lib/admin-store";
import { fetchDisplayName } from "@/lib/graph";
import { buildAuthorizeUrl, oauthConfigured, FLOW_COOKIE } from "@/lib/oauth";

export const runtime = "nodejs";

/**
 * GET /api/auth/login
 * Starts the server-side authorization-code flow: sets a short-lived
 * state/nonce cookie and redirects the browser to Microsoft sign-in.
 */
export async function GET(req: NextRequest) {
  if (!oauthConfigured()) {
    return NextResponse.redirect(
      new URL("/login?error=Azure+SSO+is+not+configured", req.nextUrl.origin)
    );
  }

  const state = crypto.randomBytes(16).toString("base64url");
  const nonce = crypto.randomBytes(16).toString("base64url");

  const res = NextResponse.redirect(
    buildAuthorizeUrl({ origin: req.nextUrl.origin, state, nonce })
  );
  res.cookies.set(FLOW_COOKIE, `${state}.${nonce}`, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.SESSION_COOKIE_SECURE === "true" ||
      process.env.IS_PRODUCTION === "true",
    path: "/",
    maxAge: 600, // 10 minutes to complete sign-in
  });
  return res;
}

/**
 * POST /api/auth/login
 * Dev-only bypass while Azure SSO is not configured (AUTH_DISABLED=true).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (process.env.AUTH_DISABLED !== "true" || !body.email) {
      return NextResponse.json(
        { error: "Use /api/auth/login (GET) for Microsoft sign-in" },
        { status: 400 }
      );
    }

    const domain = (
      process.env.ALLOWED_EMAIL_DOMAIN ?? "fourthpartner.co"
    ).toLowerCase();
    if (!String(body.email).toLowerCase().endsWith(`@${domain}`)) {
      return NextResponse.json(
        { error: `Access restricted to @${domain} accounts` },
        { status: 403 }
      );
    }
    const email = String(body.email).toLowerCase();
    let name = String(body.name ?? email.split("@")[0]);

    // Prefer the Graph display name when Graph is configured.
    const graphName = await fetchDisplayName(email);
    if (graphName) name = graphName;

    recordLogin(email, name);
    // Register in agingappDB users — new users default to the "user" role.
    upsertUserLogin(email, name);

    const cookieValue = signSession({ email, name });
    const res = NextResponse.json({ ok: true, email, name });
    const sameSite = (
      process.env.SESSION_COOKIE_SAMESITE ?? "lax"
    ).toLowerCase() as "lax" | "strict" | "none";
    res.cookies.set(SESSION_COOKIE, cookieValue, {
      httpOnly: process.env.SESSION_COOKIE_HTTPONLY !== "false",
      sameSite,
      secure:
        process.env.SESSION_COOKIE_SECURE === "true" ||
        process.env.IS_PRODUCTION === "true",
      path: "/",
      maxAge: Number(process.env.SESSION_TTL_HOURS ?? 8) * 3600,
    });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sign-in failed";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}
