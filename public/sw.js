/*
 * Service worker: makes the trip pages, the plan, photos and the map tiles for the trip
 * area open offline (on the subway). Writes are not queued: offline, the app is read only.
 *
 * Caches
 *   pages   signed-in HTML pages, network first (key ignores ?view=...)
 *   static  /_next/static and /vendor files, cache first (they are content-hashed)
 *   photos  place photos from Supabase Storage, cache first (key ignores the signed token)
 *   tiles   OpenFreeMap styles, tiles, fonts and sprites, stale-while-revalidate
 */
const VERSION = "v1";
const PAGES = `pages-${VERSION}`;
const STATIC = `static-${VERSION}`;
const PHOTOS = `photos-${VERSION}`;
const TILES = `tiles-${VERSION}`;
const KEEP = [PAGES, STATIC, PHOTOS, TILES];
const MAX_TILES = 6000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((c) => c.add(new Request("/offline", { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => !KEEP.includes(k)).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  // Sent on sign out: nothing private stays on the device.
  if (event.data === "clear") {
    event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  }
});

const pageKey = (url) => new Request(url.origin + url.pathname);
const photoKey = (url) => new Request(url.origin + url.pathname);

async function networkFirstPage(request) {
  const url = new URL(request.url);
  try {
    const res = await fetch(request);
    // Only real pages: no redirects (e.g. to /login) and no errors.
    if (res.ok && !res.redirected && url.pathname !== "/login") {
      const cache = await caches.open(PAGES);
      await cache.put(pageKey(url), res.clone());
    }
    return res;
  } catch {
    const cache = await caches.open(PAGES);
    return (
      (await cache.match(pageKey(url))) ||
      (await cache.match("/offline")) ||
      new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } })
    );
  }
}

async function cacheFirst(cacheName, request, key) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(key || request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(key || request, res.clone());
  return res;
}

let tilePuts = 0;
async function trimTiles() {
  const cache = await caches.open(TILES);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await cache.delete(keys[i]);
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(TILES);
  const hit = await cache.match(request);
  const update = fetch(request)
    .then(async (res) => {
      if (res.ok) {
        await cache.put(request, res.clone());
        if (++tilePuts % 200 === 0) trimTiles();
      }
      return res;
    })
    .catch(() => hit);
  return hit || update;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // server actions and other writes go straight through
  const url = new URL(request.url);

  if (url.hostname === "tiles.openfreemap.org") {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
  if (url.pathname.includes("/storage/v1/object/sign/place-photos/")) {
    event.respondWith(cacheFirst(PHOTOS, request, photoKey(url)));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/vendor/")) {
    event.respondWith(cacheFirst(STATIC, request));
    return;
  }
  if (url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  }
});
