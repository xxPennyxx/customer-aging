"use client";

import {
  PublicClientApplication,
  type Configuration,
} from "@azure/msal-browser";

export function msalConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID &&
      process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID
  );
}

let instance: PublicClientApplication | null = null;
let initPromise: Promise<void> | null = null;

export async function getMsal(): Promise<PublicClientApplication> {
  if (!instance) {
    const config: Configuration = {
      auth: {
        clientId: process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID!,
        authority:
          process.env.NEXT_PUBLIC_MICROSOFT_AUTHORITY ||
          `https://login.microsoftonline.com/${process.env.NEXT_PUBLIC_MICROSOFT_TENANT_ID}`,
        redirectUri:
          process.env.NEXT_PUBLIC_MICROSOFT_REDIRECT_URI ??
          (typeof window !== "undefined" ? window.location.origin : "/"),
      },
      cache: { cacheLocation: "sessionStorage" },
    };
    instance = new PublicClientApplication(config);
    initPromise = instance.initialize();
  }
  await initPromise;
  return instance!;
}
