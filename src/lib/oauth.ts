/**
 * Server-side OAuth 2.0 authorization-code flow for Azure AD (Entra ID).
 * Confidential client ("Web" platform) — the code is exchanged on the
 * server using a client secret. No MSAL in the browser.
 */

export const FLOW_COOKIE = "fpel_auth_flow";

export function oauthConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID &&
      process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID &&
      process.env.MICROSOFT_CLIENT_SECRET
  );
}

function tenant(): string {
  return process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID!;
}

function clientId(): string {
  return process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID!;
}

export function redirectUri(origin: string): string {
  return (
    process.env.MICROSOFT_REDIRECT_URI ?? `${origin}/api/auth/callback`
  );
}

/** Build the Microsoft authorize URL for the code flow. */
export function buildAuthorizeUrl(opts: {
  origin: string;
  state: string;
  nonce: string;
}): string {
  const url = new URL(
    `https://login.microsoftonline.com/${tenant()}/oauth2/v2.0/authorize`
  );
  url.searchParams.set("client_id", clientId());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri(opts.origin));
  url.searchParams.set("response_mode", "query");
  url.searchParams.set("scope", "openid profile email");
  url.searchParams.set("state", opts.state);
  url.searchParams.set("nonce", opts.nonce);
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

/** Exchange the authorization code for tokens (server-side, with secret). */
export async function exchangeCodeForIdToken(
  code: string,
  origin: string
): Promise<string> {
  const secret = process.env.MICROSOFT_CLIENT_SECRET;
  if (!secret) throw new Error("MICROSOFT_CLIENT_SECRET is not set");

  const res = await fetch(
    `https://login.microsoftonline.com/${tenant()}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId(),
        client_secret: secret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri(origin),
        scope: "openid profile email",
      }),
    }
  );

  const data = (await res.json()) as {
    id_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.id_token) {
    throw new Error(
      data.error_description ?? data.error ?? "Token exchange failed"
    );
  }
  return data.id_token;
}
