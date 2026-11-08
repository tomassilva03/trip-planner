import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { OfflineBanner, ServiceWorker } from "@/components/pwa";
import { I18nProvider } from "@/i18n/client";
import { LOCALE_TAG } from "@/i18n/locale";
import { getI18n, getLocale } from "@/i18n/server";

// Self-hosted by next/font at build time: no request leaves the site at runtime.
const text = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-text", display: "swap" });
const code = Geist_Mono({ subsets: ["latin"], variable: "--font-code", display: "swap" });
const serif = Newsreader({
  subsets: ["latin", "latin-ext"],
  axes: ["opsz"],
  variable: "--font-news",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: { default: t.app.name, template: `%s · ${t.app.name}` },
    description: t.app.description,
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f2ee" },
    { media: "(prefers-color-scheme: dark)", color: "#11110f" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html
      lang={LOCALE_TAG[locale]}
      className={`${text.variable} ${code.variable} ${serif.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <I18nProvider locale={locale}>
          <OfflineBanner />
          {children}
          <ServiceWorker />
        </I18nProvider>
      </body>
    </html>
  );
}
