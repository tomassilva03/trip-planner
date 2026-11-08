import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Barlow_Semi_Condensed } from "next/font/google";
import "./globals.css";
import { OfflineBanner, ServiceWorker } from "@/components/pwa";

// Self-hosted by next/font at build time: no request leaves the site at runtime.
const text = Atkinson_Hyperlegible_Next({
  subsets: ["latin", "latin-ext"],
  variable: "--font-text",
  display: "swap",
});
const sign = Barlow_Semi_Condensed({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-sign",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Trip planner", template: "%s · Trip planner" },
  description: "Private trip planner for Tomás and Inês",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f3f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1115" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${text.variable} ${sign.variable}`}>
      <body className="min-h-dvh antialiased">
        <OfflineBanner />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
