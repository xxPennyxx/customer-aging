import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FPEL · Customer Aging",
  description:
    "Fourth Partner Energy — customer receivables aging dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-solar-gradient">{children}</body>
    </html>
  );
}
