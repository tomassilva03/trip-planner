"use client";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useEffect, useMemo, useState } from "react";
import type { Route } from "@/app/api/routes/route";
import { kmText, usd } from "@/lib/format";
import { dayLegs, dayWarnings, googleDayUrl, hotelPoint, isMapped, type Leg } from "@/lib/geo";
import { dayLabel, dayLabelLong, effectivePrice, type Place } from "@/lib/trip";
import { DayMap, type MapStop } from "./day-map";
import { SaveMapButton } from "./save-map-button";
import type { TripState } from "./use-trip-state";

/** Walking routes for the short legs, fetched once per leg and kept for the session. */
const routeMemo: Record<string, Route | null> = {};

function useRoutes(legs: Leg[]) {
  const [routes, setRoutes] = useState<Record<string, Route | null>>(() => ({ ...routeMemo }));
  const wanted = legs.filter((l) => !l.long && !(l.key in routeMemo));
  const wantKey = wanted.map((l) => l.key).join("|");
  useEffect(() => {
    if (!wanted.length) return;
    let alive = true;
    fetch("/api/routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ legs: wanted.map((l) => [...l.from, ...l.to]) }),
    })
      .then((r) => (r.ok ? r.json() : { routes: {} }))
      .then((j: { routes: Record<string, Route | null> }) => {
        Object.assign(routeMemo, j.routes);
        if (alive) setRoutes({ ...routeMemo });
      })
      .catch(() => {
        // Routing service down or offline: straight lines, silently.
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantKey]);
  return routes;
}

function stopSub(p: Place, leg: Leg | undefined, route: Route | null | undefined) {
  let sub: string;
  if (p.off_map) sub = "Off the map: too far to draw";
  else if (p.lat === null || p.lng === null) sub = "No fixed location yet";
  else if (!leg) sub = "Start";
  else if (leg.long) sub = `${kmText(leg.km)} from the previous stop, subway likely`;
  else if (route)
    sub = `${kmText(route.distance_m / 1000)} walk, about ${Math.max(1, Math.round(route.duration_s / 60))} min`;
  else sub = `${kmText(leg.km)} from the previous stop`;
  const c = effectivePrice(p);
  return `${sub} · ${c === null ? "price not checked" : c === 0 ? "free" : usd(c) + " pp"}`;
}

function SortableStop({
  place,
  index,
  count,
  badge,
  sub,
  onMove,
  onRemove,
}: {
  place: Place;
  index: number;
  count: number;
  badge: string | null;
  sub: string;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: place.id,
  });
  const btn =
    "flex h-10 w-10 items-center justify-center rounded-lg text-ink-2 hover:bg-grid disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid grid-cols-[28px_1fr_auto] items-center gap-2 border-b border-grid py-2 ${
        isDragging ? "relative z-10 rounded-lg bg-surface shadow-lg" : ""
      }`}
      data-testid="stop"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag ${place.name} to reorder`}
        className="flex h-10 w-7 cursor-grab touch-none items-center justify-center"
      >
        {badge ? (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-on-accent">
            {badge}
          </span>
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-grid text-xs text-ink-2">
            ·
          </span>
        )}
      </button>
      <div className="min-w-0">
        <div className="text-sm">{place.name}</div>
        <div className="text-xs text-muted">{sub}</div>
      </div>
      <div className="flex">
        <button
          type="button"
          className={btn}
          disabled={index === 0}
          onClick={() => onMove(index, index - 1)}
          aria-label={`Move ${place.name} earlier`}
        >
          ↑
        </button>
        <button
          type="button"
          className={btn}
          disabled={index === count - 1}
          onClick={() => onMove(index, index + 1)}
          aria-label={`Move ${place.name} later`}
        >
          ↓
        </button>
        <button
          type="button"
          className={btn}
          onClick={() => onRemove(index)}
          aria-label={`Remove ${place.name} from the day`}
        >
          ✕
        </button>
      </div>
    </li>
  );
}

export function DaysPanel({ state }: { state: TripState }) {
  const { data, actions, day, setDay } = state;
  const { trip, plan, days } = data;
  const byId = useMemo(() => new Map(data.places.map((p) => [p.id, p])), [data.places]);
  const ids = plan[day] ?? [];
  const stops = ids.map((id) => byId.get(id)).filter((p): p is Place => !!p);

  const hotel = hotelPoint(trip);
  const legs = useMemo(() => dayLegs(hotel, stops), [hotel?.[0], hotel?.[1], stops]); // eslint-disable-line react-hooks/exhaustive-deps
  const routes = useRoutes(legs);

  const mapStops: MapStop[] = useMemo(() => {
    let n = 0;
    return stops
      .filter(isMapped)
      .map((p) => ({ id: p.id, name: p.name, n: ++n, at: [p.lat!, p.lng!] }));
  }, [stops]);

  // Distance: walking routes where we have them, straight lines otherwise.
  const walkKm = legs
    .filter((l) => !l.long)
    .reduce((a, l) => a + (routes[l.key] ? routes[l.key]!.distance_m / 1000 : l.km), 0);
  const allRouted = legs.filter((l) => !l.long).every((l) => routes[l.key]);
  const longKm = legs.filter((l) => l.long).reduce((a, l) => a + l.km, 0);
  let cost = 0;
  let missing = 0;
  stops.forEach((p) => {
    const c = effectivePrice(p);
    if (c === null) missing++;
    else cost += c;
  });
  // For a clash, suggest the nearest day (later first) with no event and no other day trip,
  // skipping the arrival and departure days.
  const di = days.indexOf(day);
  const freeDays = days
    .map((d, i) => ({ d, i }))
    .filter(({ d, i }) => i > 0 && i < days.length - 1 && d !== day)
    .filter(
      ({ d }) => !(plan[d] ?? []).some((id) => byId.get(id)?.off_map || byId.get(id)?.fixed_date),
    )
    .sort((a, b) => Math.abs(a.i - di) - Math.abs(b.i - di) || b.i - a.i)
    .map(({ d }) => dayLabelLong(d));
  const warnings = dayWarnings(stops, freeDays);
  const gUrl = googleDayUrl(trip, stops, legs);

  // Leg into each mapped stop, in order.
  const legFor = new Map<string, Leg>();
  {
    let i = hotel ? 0 : -1;
    stops.filter(isMapped).forEach((p) => {
      if (i >= 0) legFor.set(p.id, legs[i]);
      i++;
    });
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    actions.move(day, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
  };

  const mapLabel =
    `Map of ${dayLabel(day)}: ` +
    (hotel ? "hotel" : "") +
    (mapStops.length
      ? `${hotel ? ", then " : ""}${mapStops.map((s) => s.name).join(", then ")}`
      : "");

  let n = 0;
  return (
    <div>
      <div className="mb-3 grid grid-cols-4 gap-1.5" role="tablist" aria-label="Days">
        {days.map((d) => {
          const c = plan[d]?.length ?? 0;
          const on = d === day;
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setDay(d)}
              className={`rounded-lg border px-1 py-1.5 text-center text-sm leading-tight ${
                on
                  ? "border-transparent bg-accent text-on-accent"
                  : "border-line bg-surface text-ink-2 hover:bg-grid"
              }`}
            >
              {dayLabel(d)}
              <small className={`block text-[11px] ${on ? "" : "text-muted"}`}>
                {c} stop{c === 1 ? "" : "s"}
              </small>
            </button>
          );
        })}
      </div>

      <div
        className="mb-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2"
        data-testid="day-summary"
      >
        <span>
          <b className="text-ink">{dayLabelLong(day)}</b>
        </span>
        <span>
          <b className="text-ink">{stops.length}</b> stop{stops.length === 1 ? "" : "s"}
        </span>
        {legs.length > 0 && (
          <span>
            About <b className="text-ink">{kmText(walkKm)}</b>{" "}
            {allRouted ? "walking" : "in straight lines"}
            {longKm > 0 && ` + ${kmText(longKm)} by subway`}
          </span>
        )}
        <span>
          <b className="text-ink">{usd(cost)}</b> per person
          {missing ? ` + ${missing} unpriced` : ""}
        </span>
      </div>

      {warnings.map((w) => (
        <div
          key={w}
          role="note"
          className="mb-2.5 rounded-lg border border-warn bg-warn-bg px-3 py-2 text-sm text-ink"
        >
          <b>Clash: </b>
          {w}
        </div>
      ))}

      <DayMap
        hotel={hotel ? { at: hotel, name: trip.hotel_name ?? "Hotel" } : null}
        stops={mapStops}
        legs={legs}
        routes={routes}
        label={mapLabel}
      />
      <p className="mt-1.5 text-xs text-muted">
        Positions are approximate. Lines go from the hotel through the stops in order: solid lines
        are walking routes, dashed lines are long legs where the subway is likely. Use two fingers
        (or Ctrl + scroll) to move the map.
      </p>

      <SaveMapButton
        points={[
          ...(hotel ? [hotel] : []),
          ...data.places.filter(isMapped).map((p) => [p.lat!, p.lng!] as [number, number]),
        ]}
      />

      {stops.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-axis p-5 text-center text-ink-2">
          Nothing planned for this day yet. Add places with the day buttons on each card.
        </div>
      ) : (
        <DndContext
          id="day-stops"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
        >
          <ol className="mt-3" aria-label={`Stops on ${dayLabel(day)}`}>
            <li className="grid grid-cols-[28px_1fr] items-center gap-2 border-b border-grid py-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-ink text-[11px] font-bold text-page">
                H
              </span>
              <div>
                <div className="text-sm">{trip.hotel_name ?? "Hotel"}</div>
                <div className="text-xs text-muted">
                  {hotel ? "Start of the day" : "No hotel location set"}
                </div>
              </div>
            </li>
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
              {stops.map((p, i) => (
                <SortableStop
                  key={p.id}
                  place={p}
                  index={i}
                  count={stops.length}
                  badge={isMapped(p) ? String(++n) : null}
                  sub={stopSub(p, legFor.get(p.id), routes[legFor.get(p.id)?.key ?? ""])}
                  onMove={(a, b) => actions.move(day, a, b)}
                  onRemove={(k) => actions.remove(day, k)}
                />
              ))}
            </SortableContext>
          </ol>
        </DndContext>
      )}

      {gUrl && (
        <a
          className="mt-3 inline-block text-sm text-accent underline-offset-2 hover:underline"
          href={gUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open this day in Google Maps for real directions
        </a>
      )}
    </div>
  );
}
