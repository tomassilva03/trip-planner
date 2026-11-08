/**
 * Address and place search for the forms. Proxies Photon (OpenStreetMap data, no key)
 * so the browser never talks to a third party directly.
 * GET /api/geocode?q=...&lat=..&lng=..  ->  { results: [{ label, lat, lng }] }
 */
import { NextResponse } from "next/server";
import { z } from "zod";

const Query = z.object({
  q: z.string().trim().min(2).max(200),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: Record<string, string | undefined>;
};

function label(p: PhotonFeature["properties"]) {
  const street = [p.housenumber, p.street].filter(Boolean).join(" ");
  const parts = [p.name, street, p.district ?? p.locality, p.city, p.state, p.country];
  return [...new Set(parts.filter(Boolean))].join(", ");
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = Query.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) return NextResponse.json({ results: [] });
  const { q, lat, lng } = parsed.data;

  const params = new URLSearchParams({ q, limit: "6", lang: "en" });
  if (lat !== undefined && lng !== undefined) {
    params.set("lat", String(lat));
    params.set("lon", String(lng));
  }
  try {
    const res = await fetch(`https://photon.komoot.io/api/?${params}`, {
      headers: { "User-Agent": "trip-planner/1.0 (private trip planner)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return NextResponse.json({ results: [], error: "Search is unavailable" });
    const j = (await res.json()) as { features: PhotonFeature[] };
    const results = j.features.map((f) => ({
      label: label(f.properties),
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
    }));
    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ results: [], error: "Search is unavailable" });
  }
}
