/**
 * Microsoft Graph helpers (application permissions, client-credentials
 * flow, reusing the app registration already configured for SSO).
 *
 * Required Graph application permissions (grant admin consent in Azure):
 *   - User.Read.All  → look up display names at login
 *   - Mail.Send      → send aging report emails from MAIL_SENDER_UPN
 */

const GRAPH = "https://graph.microsoft.com/v1.0";

let cachedToken: { token: string; expiresAt: number } | null = null;

export function graphConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID &&
      process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID &&
      process.env.MICROSOFT_CLIENT_SECRET
  );
}

/** Mailbox the report emails are sent from. */
export function mailSender(): string {
  return process.env.MAIL_SENDER_UPN ?? "ai@fourthpartner.co";
}

async function getAppToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }
  if (!graphConfigured()) {
    throw new Error(
      "Microsoft Graph is not configured (set tenant/client ID and client secret)"
    );
  }
  const res = await fetch(
    `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID!,
        client_secret: process.env.MICROSOFT_CLIENT_SECRET!,
        grant_type: "client_credentials",
        scope: "https://graph.microsoft.com/.default",
      }),
    }
  );
  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description ?? data.error ?? "Graph token request failed"
    );
  }
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
}

/**
 * Fetch a user's display name from Microsoft Graph.
 * Returns null (never throws) so login is never blocked by Graph issues.
 */
export async function fetchDisplayName(email: string): Promise<string | null> {
  try {
    const token = await getAppToken();
    const res = await fetch(
      `${GRAPH}/users/${encodeURIComponent(email)}?$select=displayName`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { displayName?: string };
    return data.displayName?.trim() || null;
  } catch {
    return null;
  }
}

function recipients(list: string[]): { emailAddress: { address: string } }[] {
  return list.map((address) => ({ emailAddress: { address } }));
}

/** Split "a@x.co, b@x.co; c@x.co" into a clean address list. */
export function splitAddresses(raw: string | null | undefined): string[] {
  return (raw ?? "")
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter((s) => s.includes("@"));
}

/** Send a mail (with optional PDF attachment) via Graph as MAIL_SENDER_UPN. */
export async function sendMail(opts: {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  bodyHtml: string;
  attachment?: { filename: string; contentBase64: string };
}): Promise<void> {
  const token = await getAppToken();
  const message: Record<string, unknown> = {
    subject: opts.subject,
    body: { contentType: "HTML", content: opts.bodyHtml },
    toRecipients: recipients(opts.to),
    ...(opts.cc?.length ? { ccRecipients: recipients(opts.cc) } : {}),
    ...(opts.bcc?.length ? { bccRecipients: recipients(opts.bcc) } : {}),
    ...(opts.attachment
      ? {
          attachments: [
            {
              "@odata.type": "#microsoft.graph.fileAttachment",
              name: opts.attachment.filename,
              contentType: "application/pdf",
              contentBytes: opts.attachment.contentBase64,
            },
          ],
        }
      : {}),
  };

  const res = await fetch(
    `${GRAPH}/users/${encodeURIComponent(mailSender())}/sendMail`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message, saveToSentItems: true }),
    }
  );

  if (!res.ok) {
    let detail = `${res.status}`;
    try {
      const err = (await res.json()) as { error?: { message?: string } };
      detail = err.error?.message ?? detail;
    } catch {
      /* ignore */
    }
    throw new Error(`Graph sendMail failed: ${detail}`);
  }
}
