"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MlMap, Marker as MlMarker } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n/client";

type Point = { lat: number; lng: number };

/** Small map: tap or click to drop the pin, drag the pin to adjust. */
export function PinPicker({
  value,
  center,
  onChange,
}: {
  value: Point | null;
  center: Point;
  onChange: (p: Point) => void;
}) {
  const { t: msg } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const marker = useRef<MlMarker | null>(null);
  const placeRef = useRef<((p: Point) => void) | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    let m: MlMap | null = null;
    let cancelled = false;
    import("maplibre-gl").then((ml) => {
      if (cancelled || !box.current) return;
      ml.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const start = value ?? center;
      m = new ml.Map({
        container: box.current,
        style: `https://tiles.openfreemap.org/styles/${dark ? "dark" : "liberty"}`,
        center: [start.lng, start.lat],
        zoom: value ? 15 : 12,
        cooperativeGestures: true,
        attributionControl: { compact: true },
        dragRotate: false,
      });
      m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", () =>
        box.current
          ?.querySelector(".maplibregl-ctrl-attrib")
          ?.classList.remove("maplibregl-compact-show"),
      );
      const place = (p: Point) => {
        if (!marker.current) {
          const el = document.createElement("div");
          el.className = "map-pin";
          el.textContent = "•";
          marker.current = new ml.Marker({ element: el, draggable: true })
            .setLngLat([p.lng, p.lat])
            .addTo(m!);
          marker.current.on("dragend", () => {
            const ll = marker.current!.getLngLat();
            onChangeRef.current({ lat: ll.lat, lng: ll.lng });
          });
        } else marker.current.setLngLat([p.lng, p.lat]);
      };
      placeRef.current = place;
      if (value) place(value);
      m.on("click", (e) => {
        place({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        onChangeRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });
      map.current = m;
    });
    return () => {
      cancelled = true;
      marker.current = null;
      m?.remove();
      map.current = null;
    };
    // The map is created once; later value changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A search result moves the pin and the map.
  useEffect(() => {
    const m = map.current;
    if (!m || !value) return;
    placeRef.current?.(value);
    m.easeTo({ center: [value.lng, value.lat], zoom: Math.max(m.getZoom(), 15), duration: 300 });
  }, [value]);

  return (
    <div
      ref={box}
      className="h-56 w-full overflow-hidden rounded-lg border border-line bg-grid"
      role="application"
      aria-label={msg.places.pinMap}
    />
  );
}
