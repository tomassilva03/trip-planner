import type { Metadata, Viewport } from "next";
import "./globals.css";
import { OfflineBanner, ServiceWorker } from "@/components/pwa";

export const metadata: Metadata = {
  title: { default: "Trip planner", template: "%s · Trip planner" },
  description: "Private trip planner for Tomás and Inês",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9f9f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0d0d" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body className="min-h-dvh antialiased">
        <OfflineBanner />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
