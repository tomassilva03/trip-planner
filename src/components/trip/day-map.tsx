"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap, Marker as MlMarker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";
import type { Route } from "@/app/api/routes/route";
import type { Leg, LatLng } from "@/lib/geo";

export type MapStop = { id: string; name: string; n: number; at: LatLng };

const STYLE_LIGHT = "https://tiles.openfreemap.org/styles/liberty";
const STYLE_DARK = "https://tiles.openfreemap.org/styles/dark";

/** The leg between an airport and the hotel on a travel day. */
export type MapTransfer = { airport: LatLng; code: string; hotel: LatLng; label: string };

type Props = {
  hotel: { at: LatLng; name: string } | null;
  transfers?: MapTransfer[];
  stops: MapStop[];
  legs: Leg[];
  routes: Record<string, Route | null>;
  label: string;
};

function cssVar(name: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function markerEl(text: string, hotel: boolean, title: string) {
  const el = document.createElement("div");
  el.textContent = text;
  el.title = title;
  el.setAttribute("aria-hidden", "true");
  el.className = hotel ? "map-pin map-pin-hotel" : "map-pin";
  return el;
}

function lineFeatures(legs: Leg[], routes: Props["routes"], long: boolean) {
  return {
    type: "FeatureCollection" as const,
    features: legs
      .filter((l) => l.long === long)
      .map((l) => ({
        type: "Feature" as const,
        properties: {},
        geometry: {
          type: "LineString" as const,
          coordinates: routes[l.key]?.coordinates ?? [
            [l.from[1], l.from[0]],
            [l.to[1], l.to[0]],
          ],
        },
      })),
  };
}

/** The day's map: real tiles, numbered stops, walking routes and dashed subway legs. */
const NO_TRANSFERS: MapTransfer[] = [];

export function DayMap({ hotel, stops, legs, routes, label, transfers = NO_TRANSFERS }: Props) {
  const { t: msg } = useI18n();
  const td = msg.days;
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef<MlMarker[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const fitKey = JSON.stringify([
    hotel?.at,
    stops.map((s) => s.at),
    transfers.map((t) => t.airport),
  ]);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let m: MlMap | null = null;
    import("maplibre-gl")
      .then((ml) => {
        if (cancelled || !box.current) return;
        ml.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
        const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        m = new ml.Map({
          container: box.current,
          style: dark ? STYLE_DARK : STYLE_LIGHT,
          center: [-73.98, 40.75],
          zoom: 12,
          cooperativeGestures: true,
          attributionControl: { compact: true },
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
        });
        m.touchZoomRotate.disableRotation();
        m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        m.on("load", () => {
          const accent = cssVar("--accent", "#2a78d6");
          const empty = { type: "FeatureCollection" as const, features: [] };
          m!.addSource("walk", { type: "geojson", data: empty });
          m!.addSource("long", { type: "geojson", data: empty });
          m!.addSource("transfer", { type: "geojson", data: empty });
          m!.addLayer({
            id: "transfer",
            type: "line",
            source: "transfer",
            layout: { "line-cap": "round" },
            paint: {
              "line-color": cssVar("--text", "#1d2125"),
              "line-width": 3,
              "line-opacity": 0.75,
              "line-dasharray": [0.5, 2],
            },
          });
          m!.addLayer({
            id: "walk",
            type: "line",
            source: "walk",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": accent, "line-width": 4, "line-opacity": 0.85 },
          });
          m!.addLayer({
            id: "long",
            type: "line",
            source: "long",
            paint: {
              "line-color": accent,
              "line-width": 3,
              "line-opacity": 0.8,
              "line-dasharray": [2, 2],
            },
          });
          // Keep the attribution collapsed to its (i) button so it never covers the map.
          box.current
            ?.querySelector(".maplibregl-ctrl-attrib")
            ?.classList.remove("maplibregl-compact-show");
          map.current = m;
          setReady(true);
        });
        m.on("error", (e) => {
          // A failed tile is fine; a failed style means no map at all.
          if (!m?.isStyleLoaded() && String(e.error?.message ?? "").includes("style"))
            setFailed(true);
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      markers.current.forEach((mk) => mk.remove());
      markers.current = [];
      m?.remove();
      map.current = null;
    };
  }, []);

  // Markers and lines follow the day's stops.
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let alive = true;
    import("maplibre-gl").then((ml) => {
      if (!alive) return;
      markers.current.forEach((mk) => mk.remove());
      markers.current = [];
      if (hotel) {
        markers.current.push(
          new ml.Marker({ element: markerEl("H", true, hotel.name) })
            .setLngLat([hotel.at[1], hotel.at[0]])
            .addTo(m),
        );
      }
      stops.forEach((s) => {
        markers.current.push(
          new ml.Marker({ element: markerEl(String(s.n), false, s.name) })
            .setLngLat([s.at[1], s.at[0]])
            .addTo(m),
        );
      });
      transfers.forEach((t) => {
        const pin = document.createElement("div");
        pin.className = "map-airport";
        pin.textContent = t.code;
        pin.title = t.label;
        pin.setAttribute("aria-hidden", "true");
        markers.current.push(
          new ml.Marker({ element: pin }).setLngLat([t.airport[1], t.airport[0]]).addTo(m),
        );
        const tag = document.createElement("div");
        tag.className = "map-leg-tag";
        tag.textContent = t.label;
        markers.current.push(
          new ml.Marker({ element: tag })
            .setLngLat([(t.airport[1] + t.hotel[1]) / 2, (t.airport[0] + t.hotel[0]) / 2])
            .addTo(m),
        );
      });
      legs
        .filter((l) => l.long)
        .forEach((l) => {
          const el = document.createElement("div");
          el.className = "map-leg-tag";
          el.textContent = td.subwayLikely;
          markers.current.push(
            new ml.Marker({ element: el })
              .setLngLat([(l.from[1] + l.to[1]) / 2, (l.from[0] + l.to[0]) / 2])
              .addTo(m),
          );
        });
    });
    const walk = m.getSource("walk") as { setData?: (d: unknown) => void } | undefined;
    const long = m.getSource("long") as { setData?: (d: unknown) => void } | undefined;
    walk?.setData?.(lineFeatures(legs, routes, false));
    long?.setData?.(lineFeatures(legs, routes, true));
    const transfer = m.getSource("transfer") as { setData?: (d: unknown) => void } | undefined;
    transfer?.setData?.({
      type: "FeatureCollection",
      features: transfers.map((t) => ({
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: [
            [t.airport[1], t.airport[0]],
            [t.hotel[1], t.hotel[0]],
          ],
        },
      })),
    });
    return () => {
      alive = false;
    };
  }, [ready, hotel, stops, legs, routes, transfers, td]);

  // Fit to the day's points when they change.
  const fit = () => {
    const m = map.current;
    if (!m) return;
    const pts: LatLng[] = [
      ...(hotel ? [hotel.at] : []),
      ...stops.map((s) => s.at),
      ...transfers.map((t) => t.airport),
    ];
    if (!pts.length) return;
    const lats = pts.map((p) => p[0]);
    const lngs = pts.map((p) => p[1]);
    const pad = window.innerWidth < 640 ? 40 : 60;
    if (pts.length === 1) {
      m.jumpTo({ center: [lngs[0], lats[0]], zoom: 14 });
      return;
    }
    m.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: { top: pad, bottom: pad, left: pad, right: pad + 30 }, maxZoom: 15, duration: 0 },
    );
  };
  useEffect(() => {
    if (ready) fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitKey]);

  return (
    <div className="relative overflow-hidden rounded-[20px] border border-line bg-grid">
      <div
        ref={box}
        role="region"
        aria-label={label}
        className="h-[340px] w-full lg:h-[min(680px,calc(100dvh-200px))] lg:min-h-[420px]"
        data-testid="day-map"
        data-ready={ready ? "true" : "false"}
      />
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-ink-2">
          {td.mapFailed}
        </p>
      )}
      <button
        type="button"
        onClick={fit}
        className="btn btn-sm absolute top-2.5 left-2.5 text-[0.9375rem]"
      >
        {td.fitDay}
      </button>
    </div>
  );
}
