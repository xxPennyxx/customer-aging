"use client";

import { useState } from "react";
import Image from "next/image";

const SSO_URL = "/api/auth/login";

function MicrosoftLogo({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 23 23" aria-hidden="true">
      <rect x="1" y="1" width="10" height="10" fill="#F25022" />
      <rect x="12" y="1" width="10" height="10" fill="#7FBA00" />
      <rect x="1" y="12" width="10" height="10" fill="#00A4EF" />
      <rect x="12" y="12" width="10" height="10" fill="#FFB900" />
    </svg>
  );
}

type Feature = { title: string; body: string; icon: React.ReactNode };

const FEATURES: Feature[] = [
  {
    title: "Aging Bucket KPIs",
    body: "Total outstanding across 0–30, 31–60, 61–90 and 90+ day buckets, summarised the moment you sign in.",
    icon: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v6l4 2" />
      </>
    ),
  },
  {
    title: "Interactive Charts",
    body: "A pie chart of outstanding by aging bucket and a stacked bar of your top 10 customers — trends surface at a glance.",
    icon: (
      <>
        <path d="M3 3v18h18" />
        <path d="M18 17V9M13 17V5M8 17v-3" />
      </>
    ),
  },
  {
    title: "Sortable Detail Table",
    body: "Drill into every customer balance with a fast, sortable table — find exactly who owes what, and for how long.",
    icon: (
      <>
        <path d="M3 6h18M3 12h18M3 18h18" />
      </>
    ),
  },
  {
    title: "Live Receivables Data",
    body: "Reads directly from the central SQL Server receivables staging data, so the numbers are always current.",
    icon: (
      <>
        <ellipse cx="12" cy="5" rx="9" ry="3" />
        <path d="M3 5v14a9 3 0 0 0 18 0V5" />
        <path d="M3 12a9 3 0 0 0 18 0" />
      </>
    ),
  },
  {
    title: "Secure Microsoft SSO",
    body: "Sign-in is verified server-side with Microsoft Entra ID. Access is limited to @fourthpartner.co accounts.",
    icon: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  },
  {
    title: "Access Audit Trail",
    body: "Every granted sign-in is recorded, keeping access to receivables data fully accountable.",
    icon: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
      </>
    ),
  },
];

type Office = { label: string; address: string; query: string };

const OFFICES: Record<string, Office> = {
  hmt: {
    label: "HMT",
    address:
      "Fourth Partner House, Plot No N46, H No. 4-9-10, HMT Nagar, Nacharam, Hyderabad (TG), 500076",
    query:
      "Fourth+Partner+House+Plot+No+N46+HMT+Nagar+Nacharam+Hyderabad+500076",
  },
  begumpet: {
    label: "Begumpet",
    address:
      "11th floor, KURA TOWER, Motilal Nehru Nagar, Begumpet, Hyderabad (TG), 500016",
    query: "KURA+TOWER+Motilal+Nehru+Nagar+Begumpet+Hyderabad+500016",
  },
  gurugram: {
    label: "Gurugram",
    address: "3rd Floor, J-1/37, DLF City Ph-II, Gurugram (HR), 122002",
    query: "DLF+City+Ph-II+Gurugram+122002",
  },
  noida: {
    label: "Noida",
    address:
      "1st floor, Tower-B, The ITHUM Building, 109/110, Sector 62, Noida (UP), 201309",
    query: "The+ITHUM+Building+Sector+62+Noida+201309",
  },
  chennai: {
    label: "Chennai",
    address:
      "2nd Floor, 19th Ave, Sector 10, Sector 13, Ashok Nagar, Chennai (TN), 600083",
    query: "Ashok+Nagar+Chennai+600083",
  },
  mumbai: {
    label: "Mumbai",
    address:
      "5th Floor, Indiana Business Centre, Makwana Rd, Marol Naka, Andheri East, Mumbai (MH), 400059",
    query: "Indiana+Business+Centre+Marol+Naka+Andheri+East+Mumbai+400059",
  },
  pune: {
    label: "Pune",
    address:
      "1, 5th Floor, Downtown City Vista, Ashoka Nagar, Kharadi, Pune (MH), 411014",
    query: "Downtown+City+Vista+Kharadi+Pune+411014",
  },
};

const SOCIAL: [string, string, string][] = [
  [
    "LinkedIn",
    "https://in.linkedin.com/company/fourth-partner-energy-private-limited",
    "M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  ],
  [
    "YouTube",
    "https://www.youtube.com/@FourthPartnerEnergy",
    "M22.54 6.42a2.78 2.78 0 0 0-1.95-2C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.41 19c1.71.46 8.59.46 8.59.46s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33zM9.75 15.02V8.48l5.75 3.27z",
  ],
  [
    "Facebook",
    "https://www.facebook.com/FourthPartnerEnergy/",
    "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z",
  ],
  [
    "Website",
    "https://fourthpartner.co",
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z",
  ],
];

export default function HomeLanding() {
  const [office, setOffice] = useState("hmt");
  const active = OFFICES[office];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Top navigation */}
      <header className="sticky top-0 z-30 border-b border-solar-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Image
            src="/FPEL_logo.gif"
            alt="Fourth Partner Energy"
            width={150}
            height={50}
            priority
            unoptimized
          />
          <a
            href={SSO_URL}
            className="inline-flex items-center gap-2 rounded-lg bg-daylight-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-daylight-700"
          >
            Sign In
          </a>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-solar-gradient">
        <div className="absolute inset-0 bg-sun-radial" />
        <div className="relative mx-auto max-w-5xl px-5 py-20 text-center md:py-28">
          <span className="mb-6 inline-block rounded-full bg-solar-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-solar-800">
            Customer Aging &middot; Fourth Partner Energy
          </span>
          <h1 className="mb-6 text-4xl font-bold leading-tight md:text-6xl">
            Know who owes what.
            <br />
            And for how long.
          </h1>
          <p className="mx-auto mb-10 max-w-2xl text-lg text-stone-600 md:text-xl">
            The Customer Aging dashboard gives FPEL Finance and Business teams a
            live view of receivables — outstanding balances by aging bucket,
            top customers by exposure, and full drill-down to every account.
          </p>

          <a
            href={SSO_URL}
            className="group inline-flex items-center justify-center gap-3 rounded-2xl bg-daylight-600 px-8 py-4 text-lg font-semibold text-white shadow-xl transition-transform hover:scale-[1.02] hover:bg-daylight-700 md:px-12 md:py-6 md:text-2xl"
          >
            <MicrosoftLogo className="h-8 w-8 rounded bg-white p-0.5" />
            Sign In with Microsoft
          </a>
          <p className="mt-4 text-sm text-stone-500">
            Secure Microsoft sign-in &middot; Only @fourthpartner.co accounts
            are permitted.
          </p>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="mb-14 text-center">
          <h2 className="mb-3 text-3xl font-bold md:text-4xl">
            Everything you need to stay on top of receivables
          </h2>
          <p className="mx-auto max-w-2xl text-stone-500">
            Built for Finance, Sales/BD and leadership to track collections
            health without waiting on manual reports.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-solar-100 bg-white p-6 shadow-card transition-shadow hover:shadow-sun"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-solar-100">
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {f.icon}
                </svg>
              </div>
              <h3 className="mb-2 text-lg font-semibold">{f.title}</h3>
              <p className="text-sm leading-relaxed text-stone-500">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-solar-100 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="mb-14 text-center text-3xl font-bold md:text-4xl">
            From sign-in to insight in three steps
          </h2>
          <div className="grid gap-8 md:grid-cols-3">
            {[
              [
                "Sign In",
                "Use your Fourth Partner Energy Microsoft account — no separate password.",
              ],
              [
                "Review",
                "KPIs, charts and the aging table load instantly from live receivables data.",
              ],
              [
                "Act",
                "Spot overdue exposure, drill into customers and prioritise collections.",
              ],
            ].map(([title, body], i) => (
              <div key={title} className="text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-solar-500 text-lg font-bold text-white shadow-sun">
                  {i + 1}
                </div>
                <h3 className="mb-2 text-lg font-semibold">{title}</h3>
                <p className="text-sm text-stone-500">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Giant CTA */}
      <section className="bg-solar-gradient px-5 py-20 text-center">
        <h2 className="mb-4 text-3xl font-bold md:text-4xl">
          Ready to see your receivables?
        </h2>
        <p className="mx-auto mb-8 max-w-xl text-stone-600">
          Sign in with your Fourth Partner Energy account to open the
          dashboard.
        </p>
        <a
          href={SSO_URL}
          className="inline-flex items-center justify-center gap-3 rounded-2xl bg-daylight-600 px-10 py-5 text-xl font-semibold text-white shadow-xl transition-transform hover:scale-[1.02] hover:bg-daylight-700"
        >
          <MicrosoftLogo className="h-8 w-8 rounded bg-white p-0.5" />
          Sign In with Microsoft
        </a>
      </section>

      {/* Footer (matches IntelliERP / Site Survey) */}
      <footer
        id="contact"
        className="mt-auto pb-4 pt-6"
        style={{
          backgroundColor: "rgba(0,0,0,0.92)",
          borderTop: "1px solid rgba(255,255,255,0.08)",
          color: "#E4F1EC",
        }}
      >
        <div className="grid gap-6 px-[5%] md:grid-cols-[1.5fr_1fr_1fr] md:pl-[3%]">
          {/* Branding and social */}
          <div>
            <div className="mb-1.5 text-xs font-extrabold uppercase tracking-wide">
              Customer Aging
            </div>
            <p
              className="text-[0.78rem] leading-relaxed"
              style={{ color: "rgba(228,241,236,0.65)" }}
            >
              A live receivables aging dashboard &mdash; an internal platform
              by Fourth Partner Energy.
            </p>
            <div className="mt-3 flex gap-3">
              {SOCIAL.map(([title, href, d]) => (
                <a
                  key={title}
                  href={href}
                  target="_blank"
                  rel="noopener"
                  title={title}
                  className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full transition-all hover:-translate-y-0.5"
                  style={{
                    background: "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.08)",
                    color: "rgba(228,241,236,0.65)",
                  }}
                >
                  <svg
                    className="h-[15px] w-[15px]"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={d} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Offices with interactive selector */}
          <div>
            <div className="mb-2 text-xs font-extrabold uppercase tracking-wide">
              Our Offices
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {Object.entries(OFFICES).map(([id, o]) => {
                const isActive = id === office;
                return (
                  <button
                    key={id}
                    onClick={() => setOffice(id)}
                    className="rounded-full px-2.5 py-[3px] text-[0.7rem] transition-all"
                    style={
                      isActive
                        ? {
                            background: "#00b9e1",
                            color: "#000",
                            border: "1px solid #00b9e1",
                            fontWeight: 700,
                          }
                        : {
                            background: "rgba(255,255,255,0.05)",
                            border: "1px solid rgba(255,255,255,0.1)",
                            color: "#E4F1EC",
                          }
                    }
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-start gap-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#00b9e1"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="mt-px flex-shrink-0"
              >
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${active.query}`}
                target="_blank"
                rel="noopener"
                className="text-[0.78rem] leading-snug transition-colors hover:text-[#00b9e1]"
                style={{ color: "rgba(228,241,236,0.65)" }}
              >
                {active.address}
              </a>
            </div>
          </div>

          {/* Contact */}
          <div>
            <div className="mb-2 text-xs font-extrabold uppercase tracking-wide">
              Contact Us
            </div>
            <div className="mb-3">
              <span
                className="mb-0.5 block text-[0.68rem] font-bold uppercase tracking-wide"
                style={{ color: "#E4F1EC", opacity: 0.8 }}
              >
                Phone
              </span>
              <span
                className="text-[0.78rem]"
                style={{ color: "rgba(228,241,236,0.65)" }}
              >
                +91 40-27158865
              </span>
            </div>
            <div>
              <span
                className="mb-0.5 block text-[0.68rem] font-bold uppercase tracking-wide"
                style={{ color: "#E4F1EC", opacity: 0.8 }}
              >
                Digital Transformation
              </span>
              <a
                href="mailto:digitaltransformation@fourthpartner.co"
                className="text-[0.75rem] font-semibold"
                style={{ color: "#00b9e1" }}
              >
                digitaltransformation@fourthpartner.co
              </a>
            </div>
          </div>
        </div>

        <div
          className="mt-4 pt-3 text-[0.72rem] px-[5%] md:pl-[10%]"
          style={{
            borderTop: "1px solid rgba(255,255,255,0.05)",
            color: "rgba(228,241,236,0.65)",
          }}
        >
          &copy; {new Date().getFullYear()} Fourth Partner Energy. All rights
          reserved.
        </div>
      </footer>
    </div>
  );
}
