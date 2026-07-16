import { cookies } from "next/headers";
import { verifySession, SESSION_COOKIE } from "@/lib/session";
import Dashboard from "@/components/Dashboard";
import HomeLanding from "@/components/HomeLanding";

export const dynamic = "force-dynamic";

export default async function Home() {
  const cookieStore = await cookies();
  const session = verifySession(cookieStore.get(SESSION_COOKIE)?.value);

  // Signed out: public landing page with the sign-in CTA.
  if (!session) return <HomeLanding />;

  return <Dashboard userEmail={session.email} userName={session.name} />;
}
