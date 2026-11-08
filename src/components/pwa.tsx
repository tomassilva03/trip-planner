"use client";
import { useEffect, useSyncExternalStore } from "react";
import { useI18n } from "@/i18n/client";

/** Registers the service worker (production builds only, so dev never serves stale code). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
  }, []);
  return null;
}

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

export function useOnline() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

/** Clear banner while offline: the plan can be read, not changed. */
export function OfflineBanner() {
  const online = useOnline();
  const { t } = useI18n();
  if (online) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-40 bg-warn-bg px-4 py-2 text-center text-sm text-ink"
      style={{ borderBottom: "1px solid var(--warn)" }}
    >
      <b>{t.app.offlineBannerLead}</b> {t.app.offlineBannerText}
    </div>
  );
}

/** Tells the service worker to drop every cache (used on sign out). */
export async function clearOfflineData() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    reg?.active?.postMessage("clear");
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // Nothing cached, or no service worker: fine.
  }
}
