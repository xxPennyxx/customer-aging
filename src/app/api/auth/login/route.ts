import { NextRequest, NextResponse } from "next/server";
import { signSession, SESSION_COOKIE } from "@/lib/session";
import { verifyAzureIdToken } from "@/lib/verify-token";
import { recordLogin } from "@/lib/access-store";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let email: string;
    let name: string;

    if (body.idToken) {
      // Production path: verify the Azure AD ID token signature,
      // issuer, audience and email domain.
      const user = await verifyAzureIdToken(body.idToken);
      email = user.email;
      name = user.name;
    } else if (process.env.AUTH_DISABLED === "true" && body.email) {
      // Dev-only bypass while the Azure app registration is pending.
      const domain = (
        process.env.ALLOWED_EMAIL_DOMAIN ?? "fourthpartner.co"
      ).toLowerCase();
      if (!String(body.email).toLowerCase().endsWith(`@${domain}`)) {
        return NextResponse.json(
          { error: `Access restricted to @${domain} accounts` },
          { status: 403 }
        );
      }
      email = String(body.email).toLowerCase();
      name = String(body.name ?? email.split("@")[0]);
    } else {
      return NextResponse.json({ error: "idToken required" }, { status: 400 });
    }

    recordLogin(email, name);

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
