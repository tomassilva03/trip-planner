/**
 * Walking routes for short legs, cached in route_cache.
 * POST { legs: [[fromLat, fromLng, toLat, toLng], ...] } -> { routes: { [key]: Route | null } }
 * null means "no route": the client draws a straight line instead.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { haversineKm, legKey, LONG_LEG_KM, type LatLng } from "@/lib/geo";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";

export type Route = { coordinates: [number, number][]; distance_m: number; duration_s: number };

const coord = z.number().finite();
const Body = z.object({
  legs: z
    .array(
      z.tuple([
        coord.min(-90).max(90),
        coord.min(-180).max(180),
        coord.min(-90).max(90),
        coord.min(-180).max(180),
      ]),
    )
    .max(40),
});

const UA = "trip-planner/1.0 (private trip planner)";

async function fetchRoute(a: LatLng, b: LatLng): Promise<Route | null> {
  const key = process.env.ORS_API_KEY;
  const signal = AbortSignal.timeout(8000);
  try {
    if (key) {
      const res = await fetch(
        "https://api.openrouteservice.org/v2/directions/foot-walking/geojson",
        {
          method: "POST",
          headers: { Authorization: key, "Content-Type": "application/json", "User-Agent": UA },
          body: JSON.stringify({
            coordinates: [
              [a[1], a[0]],
              [b[1], b[0]],
            ],
          }),
          signal,
        },
      );
      if (!res.ok) return null;
      const j = await res.json();
      const f = j.features?.[0];
      if (!f) return null;
      return {
        coordinates: f.geometry.coordinates,
        distance_m: Math.round(f.properties.summary.distance),
        duration_s: Math.round(f.properties.summary.duration),
      };
    }
    const url = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`;
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal });
    if (!res.ok) return null;
    const j = await res.json();
    const r = j.routes?.[0];
    if (j.code !== "Ok" || !r) return null;
    return {
      coordinates: r.geometry.coordinates,
      distance_m: Math.round(r.distance),
      duration_s: Math.round(r.duration),
    };
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid legs" }, { status: 400 });

  const db = await createClient();
  const legs = parsed.data.legs
    .map(([a, b, c, d]) => ({ from: [a, b] as LatLng, to: [c, d] as LatLng }))
    .filter((l) => haversineKm(l.from, l.to) <= LONG_LEG_KM)
    .map((l) => ({ ...l, key: legKey(l.from, l.to) }));
  const routes: Record<string, Route | null> = {};
  if (!legs.length) return NextResponse.json({ routes });

  const { data: cached } = await db
    .from("route_cache")
    .select("key, geojson, distance_m, duration_s")
    .in(
      "key",
      legs.map((l) => l.key),
    );
  cached?.forEach((c) => {
    routes[c.key] = {
      coordinates: (c.geojson as { coordinates: [number, number][] }).coordinates,
      distance_m: c.distance_m ?? 0,
      duration_s: c.duration_s ?? 0,
    };
  });

  const missing = legs.filter((l) => !(l.key in routes));
  const fetched = await Promise.all(missing.map((l) => fetchRoute(l.from, l.to)));
  const rows = missing.flatMap((l, i) => {
    const r = fetched[i];
    routes[l.key] = r;
    if (!r) return [];
    return [
      {
        key: l.key,
        geojson: { type: "LineString", coordinates: r.coordinates } as unknown as Json,
        distance_m: r.distance_m,
        duration_s: r.duration_s,
      },
    ];
  });
  if (rows.length) await db.from("route_cache").upsert(rows, { onConflict: "key" });

  return NextResponse.json({ routes });
}
