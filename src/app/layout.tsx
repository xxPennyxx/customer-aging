import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FPEL · Customer Aging",
  description:
    "Fourth Partner Energy — customer receivables aging dashboard",
};

/** Restores the persisted theme variables before first paint (no flash). */
const THEME_BOOT = `try{var m=JSON.parse(localStorage.getItem("fpel-aging-theme-vars")||"null");if(m){var r=document.documentElement;for(var k in m){if(k==="--color-scheme"){r.style.colorScheme=m[k];}else{r.style.setProperty(k,m[k]);}}}}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // suppressHydrationWarning: the theme boot script sets CSS variables on
  // <html> before hydration, which React would otherwise flag as a
  // server/client attribute mismatch.
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-solar-gradient">
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        {children}
      </body>
    </html>
  );
}
