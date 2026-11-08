import type { Metadata } from "next";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.app.offlineTitle };
}

/** Shown by the service worker for pages that were never opened online on this device. */
export default async function OfflinePage() {
  const { t } = await getI18n();
  return (
    <main className="mx-auto max-w-md px-5 py-16 text-center">
      <h1 className="font-display mb-2 text-3xl">{t.app.youAreOffline}</h1>
      <p className="mb-6 text-ink-2">{t.app.offlineText}</p>
      {/* A full page load, so the service worker can serve the saved trip list. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="link">
        {t.app.tryTrips}
      </a>
    </main>
  );
}
