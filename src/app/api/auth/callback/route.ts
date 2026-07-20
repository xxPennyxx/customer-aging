import { NextRequest, NextResponse } from "next/server";
import { signSession, SESSION_COOKIE } from "@/lib/session";
import { verifyAzureIdToken } from "@/lib/verify-token";
import { recordLogin } from "@/lib/access-store";
import { upsertUserLogin } from "@/lib/admin-store";
import { fetchDisplayName } from "@/lib/graph";
import { exchangeCodeForIdToken, FLOW_COOKIE } from "@/lib/oauth";

export const runtime = "nodejs";

function loginError(origin: string, message: string): NextResponse {
  const url = new URL("/login", origin);
  url.searchParams.set("error", message);
  const res = NextResponse.redirect(url);
  res.cookies.set(FLOW_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

/**
 * GET /api/auth/callback
 * Microsoft redirects here with ?code&state. The code is exchanged
 * server-side (client secret), the ID token verified, and the
 * HMAC-signed session cookie issued.
 */
export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin;
  const params = req.nextUrl.searchParams;

  const azureError = params.get("error_description") ?? params.get("error");
  if (azureError) return loginError(origin, azureError);

  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state) return loginError(origin, "Missing code or state");

  const flow = req.cookies.get(FLOW_COOKIE)?.value ?? "";
  const [expectedState, expectedNonce] = flow.split(".");
  if (!expectedState || state !== expectedState) {
    return loginError(origin, "Invalid sign-in state — please try again");
  }

  try {
    const idToken = await exchangeCodeForIdToken(code, origin);
    const user = await verifyAzureIdToken(idToken, expectedNonce);

    // Display name from Microsoft Graph (falls back to the ID token name).
    const graphName = await fetchDisplayName(user.email);
    if (graphName) user.name = graphName;

    recordLogin(user.email, user.name);
    // Register in agingappDB users — new users default to the "user" role.
    const appUser = upsertUserLogin(user.email, user.name);
    if (!appUser.active) {
      return loginError(
        origin,
        "Your account has been deactivated. Please contact an administrator."
      );
    }

    const res = NextResponse.redirect(new URL("/", origin));
    res.cookies.set(FLOW_COOKIE, "", { path: "/", maxAge: 0 });
    const sameSite = (
      process.env.SESSION_COOKIE_SAMESITE ?? "lax"
    ).toLowerCase() as "lax" | "strict" | "none";
    res.cookies.set(SESSION_COOKIE, signSession(user), {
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
    return loginError(origin, message);
  }
}
