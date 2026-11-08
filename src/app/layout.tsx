import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { OfflineBanner, ServiceWorker } from "@/components/pwa";

// Self-hosted by next/font at build time: no request leaves the site at runtime.
const text = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-text", display: "swap" });
const code = Geist_Mono({ subsets: ["latin"], variable: "--font-code", display: "swap" });
const serif = Newsreader({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  variable: "--font-news",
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
    { media: "(prefers-color-scheme: light)", color: "#f4f2ee" },
    { media: "(prefers-color-scheme: dark)", color: "#11110f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${text.variable} ${code.variable} ${serif.variable}`}>
      <body className="min-h-dvh antialiased">
        <OfflineBanner />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
