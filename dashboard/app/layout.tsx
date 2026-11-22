import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";
import SiteNav from "@/components/SiteNav";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", display: "swap" });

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
      <body
        className={`${sans.variable} ${display.variable} ${mono.variable} font-sans antialiased`}
      >
        <SiteNav />
        {children}
      </body>
    </html>
  );
}
