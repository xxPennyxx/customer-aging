import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

/**
 * Server-side verification of the Azure AD (Entra ID) ID token
 * obtained via the server-side authorization-code flow.
 */
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks() {
  if (!jwks) {
    const tenant = process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID;
    jwks = createRemoteJWKSet(
      new URL(
        `https://login.microsoftonline.com/${tenant}/discovery/v2.0/keys`
      )
    );
  }
  return jwks;
}

export interface VerifiedUser {
  email: string;
  name: string;
}

export async function verifyAzureIdToken(
  idToken: string,
  expectedNonce?: string
): Promise<VerifiedUser> {
  const tenant = process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID;
  const clientId = process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID;
  if (!tenant || !clientId) {
    throw new Error("Azure AD is not configured (tenant / client id missing)");
  }

  const { payload } = await jwtVerify(idToken, getJwks(), {
    issuer: `https://login.microsoftonline.com/${tenant}/v2.0`,
    audience: clientId,
  });

  if (expectedNonce && payload.nonce !== expectedNonce) {
    throw new Error("Nonce mismatch — please try signing in again");
  }

  const email = extractEmail(payload);
  if (!email) throw new Error("No email claim in token");

  const domain = (process.env.ALLOWED_EMAIL_DOMAIN ?? "fourthpartner.co")
    .toLowerCase()
    .trim();
  if (!email.toLowerCase().endsWith(`@${domain}`)) {
    throw new Error(`Access restricted to @${domain} accounts`);
  }

  return { email, name: (payload.name as string) ?? email };
}

function extractEmail(payload: JWTPayload): string | null {
  const candidate =
    (payload.email as string) ??
    (payload.preferred_username as string) ??
    (payload.upn as string);
  return candidate && candidate.includes("@") ? candidate : null;
}
