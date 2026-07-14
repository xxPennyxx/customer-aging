"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Sun, LogIn, Loader2, ShieldCheck } from "lucide-react";
import { getMsal, msalConfigured } from "@/lib/msal";

const SolarScene = dynamic(() => import("@/components/SolarScene"), {
  ssr: false,
});

export default function LoginPage() {
  const router = useRouter();
  const container = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devEmail, setDevEmail] = useState("");
  const ssoReady = msalConfigured();

  useGSAP(
    () => {
      gsap.from(".login-anim", {
        y: 24,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: "power3.out",
      });
    },
    { scope: container }
  );

  async function createSession(body: Record<string, string>) {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Sign-in failed");
    router.push("/");
    router.refresh();
  }

  async function handleSso() {
    setBusy(true);
    setError(null);
    try {
      const msal = await getMsal();
      const result = await msal.loginPopup({
        scopes: ["openid", "profile", "email"],
        prompt: "select_account",
      });
      if (!result.idToken) throw new Error("No ID token returned");
      await createSession({ idToken: result.idToken });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleDev(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await createSession({ email: devEmail });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={container} className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 bg-sun-radial" />
      <div className="absolute inset-0">
        <SolarScene />
      </div>

      <main className="relative z-10 flex min-h-screen items-center justify-center p-6">
        <div className="card login-anim w-full max-w-md p-8">
          <div className="login-anim mb-6 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-solar-400 text-white shadow-sun">
              <Sun size={24} />
            </span>
            <div>
              <h1 className="text-lg font-semibold text-ink">
                Customer Aging
              </h1>
              <p className="text-xs text-stone-500">
                Fourth Partner Energy · Receivables
              </p>
            </div>
          </div>

          {ssoReady ? (
            <button
              onClick={handleSso}
              disabled={busy}
              className="login-anim flex w-full items-center justify-center gap-2 rounded-xl bg-daylight-600 px-4 py-3 font-medium text-white transition hover:bg-daylight-700 disabled:opacity-60"
            >
              {busy ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <LogIn size={18} />
              )}
              Sign in with Microsoft
            </button>
          ) : (
            <form onSubmit={handleDev} className="login-anim space-y-3">
              <p className="rounded-lg bg-solar-50 p-3 text-xs text-solar-800">
                Azure SSO not configured yet — dev sign-in is active. Add your
                Client ID and Tenant ID to <code>.env.local</code> and set{" "}
                <code>AUTH_DISABLED=false</code> to enable Microsoft SSO.
              </p>
              <input
                type="email"
                required
                value={devEmail}
                onChange={(e) => setDevEmail(e.target.value)}
                placeholder="you@fourthpartner.co"
                className="w-full rounded-xl border border-solar-200 bg-white px-4 py-3 text-sm outline-none focus:border-solar-400 focus:ring-2 focus:ring-solar-200"
              />
              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-solar-500 px-4 py-3 font-medium text-white transition hover:bg-solar-600 disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <LogIn size={18} />
                )}
                Continue
              </button>
            </form>
          )}

          {error && (
            <p className="login-anim mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          <p className="login-anim mt-6 flex items-center gap-1.5 text-[11px] text-stone-400">
            <ShieldCheck size={13} />
            Access limited to @fourthpartner.co accounts · HMAC-signed session
          </p>
        </div>
      </main>
    </div>
  );
}
