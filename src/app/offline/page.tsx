import type { Metadata } from "next";

export const metadata: Metadata = { title: "Offline" };

/** Shown by the service worker for pages that were never opened online on this device. */
export default function OfflinePage() {
  return (
    <main className="mx-auto max-w-md px-5 py-16 text-center">
      <h1 className="mb-2 text-xl font-semibold">You are offline</h1>
      <p className="mb-6 text-ink-2">
        This page has not been saved on this device yet. Trips you opened while online are available
        offline, read only.
      </p>
      {/* A full page load, so the service worker can serve the saved trip list. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="text-accent underline">
        Try your trips
      </a>
    </main>
  );
}
