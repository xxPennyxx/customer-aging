import crypto from "crypto";

export const SESSION_COOKIE = "fpel_aging_session";

export interface Session {
  email: string;
  name: string;
  /** unix seconds */
  exp: number;
}

function secret(): string {
  const s = process.env.SECRET_KEY;
  if (!s || s.length < 32) {
    throw new Error("SECRET_KEY missing or too short (min 32 chars)");
  }
  return s;
}

function hmac(data: string): string {
  return crypto.createHmac("sha256", secret()).update(data).digest("base64url");
}

/** Serialize + HMAC-sign a session into a cookie value. */
export function signSession(payload: Omit<Session, "exp">): string {
  const ttlHours = Number(process.env.SESSION_TTL_HOURS ?? 8);
  const session: Session = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlHours * 3600,
  };
  const body = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${body}.${hmac(body)}`;
}

/** Verify signature + expiry. Returns null on any failure. */
export function verifySession(cookieValue: string | undefined): Session | null {
  if (!cookieValue) return null;
  const dot = cookieValue.lastIndexOf(".");
  if (dot <= 0) return null;
  const body = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  const expected = hmac(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const session = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as Session;
    if (!session.email || session.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return session;
  } catch {
    return null;
  }
}
