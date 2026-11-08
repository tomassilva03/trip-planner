"use client";
/**
 * "Save the map for offline use": fetches the map tiles that cover the trip's places so the
 * service worker keeps them. Tiles come from OpenFreeMap (no key).
 */

type Bbox = { west: number; south: number; east: number; north: number };

const lon2x = (lon: number, z: number) => Math.floor(((lon + 180) / 360) * 2 ** z);
const lat2y = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
};

/** Tile coordinates covering a bounding box for zoom levels minZ..maxZ. */
export function tilesFor(b: Bbox, minZ: number, maxZ: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let z = minZ; z <= maxZ; z++) {
    const x0 = lon2x(b.west, z);
    const x1 = lon2x(b.east, z);
    const y0 = lat2y(b.north, z);
    const y1 = lat2y(b.south, z);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push([z, x, y]);
  }
  return out;
}

export function bboxOf(points: [number, number][], padDeg = 0.01): Bbox | null {
  if (!points.length) return null;
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  return {
    west: Math.min(...lngs) - padDeg,
    east: Math.max(...lngs) + padDeg,
    south: Math.min(...lats) - padDeg,
    north: Math.max(...lats) + padDeg,
  };
}

export const MAX_OFFLINE_TILES = 2500;

/** Fetches every tile (and the style's other files) so the service worker caches them. */
export async function saveMapOffline(
  bbox: Bbox,
  styleUrl: string,
  onProgress: (done: number, total: number) => void,
): Promise<{ saved: number; total: number }> {
  const style = await (await fetch(styleUrl)).json();
  const urls = new Set<string>([styleUrl]);
  if (style.sprite) {
    const sprites = Array.isArray(style.sprite)
      ? style.sprite.map((s: { url: string }) => s.url)
      : [style.sprite];
    for (const s of sprites)
      for (const ext of [".json", ".png", "@2x.json", "@2x.png"]) urls.add(s + ext);
  }
  for (const src of Object.values(style.sources ?? {}) as { url?: string; tiles?: string[] }[]) {
    let templates = src.tiles;
    if (!templates && src.url) {
      urls.add(src.url);
      templates = (await (await fetch(src.url)).json()).tiles;
    }
    if (!templates?.length) continue;
    let maxZ = 15;
    while (maxZ > 11 && tilesFor(bbox, 11, maxZ).length > MAX_OFFLINE_TILES) maxZ--;
    for (const [z, x, y] of tilesFor(bbox, 11, maxZ)) {
      urls.add(
        templates[0].replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y)),
      );
    }
  }

  const list = [...urls];
  let done = 0;
  let saved = 0;
  const worker = async () => {
    while (list.length) {
      const u = list.shift()!;
      try {
        const res = await fetch(u);
        if (res.ok) saved++;
      } catch {
        // skip a tile that fails
      }
      onProgress(++done, urls.size);
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return { saved, total: urls.size };
}
