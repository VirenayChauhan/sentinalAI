import type { Metadata, Viewport } from "next";
import SiteNav from "@/components/SiteNav";
// Self-hosted fonts (no build-time network dependency); the variable axes match what
// next/font/google delivered, and swap behaviour is identical via font-display: swap.
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource/instrument-serif";
import "@fontsource/instrument-serif/400-italic.css";
import "./globals.css";

const title = "Sentinel Arena: an AI attacker, an AI defender";
const description =
  "Watch an AI attacker try to break a small web app while an AI defender reads the traffic, patches the code, and proves the fix by replaying the attack.";

export const metadata: Metadata = {
  metadataBase: new URL("https://sentinal-ai-delta.vercel.app"),
  title: {
    default: title,
    template: "%s · Sentinel Arena",
  },
  description,
  openGraph: {
    title,
    description,
    siteName: "Sentinel Arena",
    type: "website",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0b09",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <SiteNav />
        {children}
      </body>
    </html>
  );
}
