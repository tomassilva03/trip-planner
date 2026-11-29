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
import { dayClashes, dayLegs, googleDayUrl, hotelPoint, isMapped, type Leg } from "@/lib/geo";
import { canBeOnDay, dayLabel, dayLabelLong, effectivePrice, type Place } from "@/lib/trip";
import { airportOf } from "@/lib/airports";
import { dayTransfers } from "@/lib/travel";
import { DayMap, type MapStop, type MapTransfer } from "./day-map";
import { TransferCard } from "./transfer-card";
import { AddToDay } from "./add-to-day";
import { DownloadSheet } from "./download-sheet";
import { useI18n } from "@/i18n/client";
import type { Messages } from "@/i18n/messages";
import type { Locale } from "@/i18n/locale";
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

function stopSub(
  p: Place,
  leg: Leg | undefined,
  route: Route | null | undefined,
  d: Messages["days"],
  locale: Locale,
) {
  const km = (n: number) => kmText(n, locale);
  let sub: string;
  if (p.off_map) sub = d.offMap;
  else if (p.lat === null || p.lng === null) sub = d.noLocationYet;
  else if (!leg) sub = d.start;
  else if (leg.long) sub = d.longLeg(km(leg.km));
  else if (route)
    sub = d.walk(km(route.distance_m / 1000), Math.max(1, Math.round(route.duration_s / 60)));
  else sub = d.fromPrevious(km(leg.km));
  const c = effectivePrice(p);
  return `${sub} · ${c === null ? d.priceNotChecked : c === 0 ? d.free : d.pp(usd(c, locale))}`;
}

type LineKind = "walk" | "long" | "none";

/** Half of the route line beside a stop: solid for walking, dashed where the subway is likely. */
function Segment({ kind, half }: { kind: LineKind; half: "top" | "bottom" }) {
  if (kind === "none") return null;
  return (
    <span
      aria-hidden="true"
      className={`absolute left-1/2 -translate-x-1/2 ${half === "top" ? "top-0 bottom-1/2" : "top-1/2 bottom-0"} ${
        kind === "long" ? "w-0 border-l-[3px] border-dashed border-accent" : "w-[3px] bg-accent"
      }`}
    />
  );
}

const ICONS = {
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  remove: "M7 7l10 10M17 7L7 17",
};

function Icon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

function SortableStop({
  place,
  index,
  count,
  badge,
  sub,
  lineIn,
  lineOut,
  onMove,
  onRemove,
  days,
  day,
  onMoveDay,
  readOnly,
}: {
  place: Place;
  index: number;
  count: number;
  badge: string | null;
  sub: string;
  lineIn: LineKind;
  lineOut: LineKind;
  onMove: (from: number, to: number) => void;
  onRemove: (index: number) => void;
  days: string[];
  day: string;
  onMoveDay: (day: string) => void;
  /** View-only login: the stop without its drag, move and remove controls. */
  readOnly: boolean;
}) {
  const { locale, t: msg } = useI18n();
  const td = msg.days;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: place.id,
    disabled: readOnly,
  });
  const btn =
    "flex h-11 w-11 items-center justify-center rounded-[10px] text-ink-2 hover:bg-grid hover:text-ink disabled:opacity-25 disabled:hover:bg-transparent";
  const dot = badge ? (
    <span className="font-display flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-surface bg-accent text-sm text-on-accent shadow-sm">
      {badge}
    </span>
  ) : (
    <span className="h-4 w-4 rounded-full border-2 border-axis bg-surface" />
  );
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`grid grid-cols-[40px_1fr_auto] items-center gap-x-2.5 ${
        isDragging ? "relative z-10 rounded-xl bg-surface shadow-lg ring-1 ring-line" : ""
      }`}
      data-testid="stop"
    >
      <span className="relative flex items-center justify-center self-stretch">
        {!isDragging && <Segment kind={lineIn} half="top" />}
        {!isDragging && <Segment kind={lineOut} half="bottom" />}
        {readOnly ? (
          <span className="relative flex h-11 w-10 items-center justify-center">{dot}</span>
        ) : (
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={td.drag(place.name)}
            className="relative flex h-11 w-10 cursor-grab touch-none items-center justify-center active:cursor-grabbing"
          >
            {dot}
          </button>
        )}
      </span>
      <div className="min-w-0 py-2.5">
        <div className="text-sm leading-snug font-medium">{place.name}</div>
        <div className="mt-0.5 text-xs leading-snug text-ink-2">{sub}</div>
        {!readOnly && (
          <>
            <label className="sr-only" htmlFor={`move-${place.id}`}>
              {td.moveTo(place.name)}
            </label>
            <select
              id={`move-${place.id}`}
              value=""
              onChange={(e) => e.target.value && onMoveDay(e.target.value)}
              className="mt-1.5 h-11 max-w-full rounded-[10px] border border-line bg-surface pr-7 pl-2.5 text-sm text-ink-2 hover:border-[var(--border-strong)]"
            >
              <option value="">{td.moveToDay}</option>
              {days
                .filter((d) => d !== day)
                .map((d) => (
                  <option key={d} value={d} disabled={!canBeOnDay(place, d)}>
                    {dayLabelLong(d, locale)}
                  </option>
                ))}
            </select>
          </>
        )}
      </div>
      {!readOnly && (
        <div className="flex">
          <button
            type="button"
            className={btn}
            disabled={index === 0}
            onClick={() => onMove(index, index - 1)}
            aria-label={td.earlier(place.name)}
          >
            <Icon d={ICONS.up} />
          </button>
          <button
            type="button"
            className={btn}
            disabled={index === count - 1}
            onClick={() => onMove(index, index + 1)}
            aria-label={td.later(place.name)}
          >
            <Icon d={ICONS.down} />
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => onRemove(index)}
            aria-label={td.removeFromDay(place.name)}
          >
            <Icon d={ICONS.remove} />
          </button>
        </div>
      )}
    </li>
  );
}

export function DaysPanel({ state }: { state: TripState }) {
  const { data, actions, day, setDay } = state;
  const { locale, t: msg } = useI18n();
  const td = msg.days;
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
    .map(({ d }) => dayLabelLong(d, locale));
  const warnings = dayClashes(stops).map((c) => td.clashText(c.event, c.trip, freeDays[0] ?? null));
  const gUrl = googleDayUrl(trip, stops, legs);

  // Travel days: from the airport to the hotel, and from the hotel to the airport.
  const transfers = dayTransfers(data.flights, day);
  const mapTransfers: MapTransfer[] = useMemo(
    () =>
      hotel
        ? [
            ...transfers.arrive.map((f) => ({
              code: f.to_code,
              label: msg.trip.fromAirport(f.to_code),
            })),
            ...transfers.leave.map((f) => ({
              code: f.from_code,
              label: msg.trip.toAirport(f.from_code),
            })),
          ].flatMap((t) => {
            const a = airportOf(t.code);
            return a ? [{ ...t, airport: a.at, hotel }] : [];
          })
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hotel?.[0], hotel?.[1], data.flights, day],
  );

  // Leg into each mapped stop, in order.
  const legFor = new Map<string, Leg>();
  {
    let i = hotel ? 0 : -1;
    stops.filter(isMapped).forEach((p) => {
      if (i >= 0) legFor.set(p.id, legs[i]);
      i++;
    });
  }

  // Route line beside each stop: an off-map stop sits on the leg that passes it.
  const lineKind: LineKind[] = new Array(stops.length).fill("none");
  {
    let next: LineKind = "none";
    for (let i = stops.length - 1; i >= 0; i--) {
      const p = stops[i];
      if (isMapped(p)) {
        const leg = legFor.get(p.id);
        lineKind[i] = leg ? (leg.long ? "long" : "walk") : "none";
        next = lineKind[i];
      } else lineKind[i] = next;
    }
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
    td.mapOf(dayLabel(day, locale)) +
    (hotel ? td.hotelWord : "") +
    (mapStops.length ? `${hotel ? td.then : ""}${mapStops.map((s) => s.name).join(td.then)}` : "");

  let n = 0;
  return (
    // Phones: days, map, stops. Desktop: days and stops on the left, the map kept in view.
    <div className="grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:grid-rows-[auto_1fr] lg:items-start">
      <div className="lg:col-start-1 lg:row-start-1">
        <div className="mb-5 grid grid-cols-4 gap-1.5" role="tablist" aria-label={td.days}>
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
                className={`rounded-xl border px-1 pt-1.5 pb-1 text-center leading-tight transition-colors ${
                  on
                    ? "border-ink bg-ink text-page"
                    : "border-line bg-surface text-ink hover:border-[var(--border-strong)]"
                }`}
              >
                <span className="font-display block text-[1.0625rem]">{dayLabel(d, locale)}</span>
                <small className={`block text-xs ${on ? "" : "text-muted"}`}>{td.stops(c)}</small>
              </button>
            );
          })}
        </div>

        <div className="mb-3" data-testid="day-summary">
          <h2 className="font-display text-[2rem] leading-tight">{dayLabelLong(day, locale)}</h2>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
            <span>
              <b className="font-medium text-ink">{stops.length}</b>
              {td.stopWord(stops.length)}
            </span>
            {legs.length > 0 && (
              <span>
                {td.about}
                <b className="font-medium text-ink">{kmText(walkKm, locale)}</b>{" "}
                {allRouted ? td.walking : td.straight}
                {longKm > 0 && td.bySubway(kmText(longKm, locale))}
              </span>
            )}
            <span>
              <b className="font-medium text-ink">{usd(cost, locale)}</b>
              {td.perPerson}
              {missing ? td.unpriced(missing) : ""}
            </span>
          </p>
        </div>

        {warnings.map((w) => (
          <div key={w} role="note" className="note-warn mb-3">
            <b>{td.clash}</b>
            {w}
          </div>
        ))}
      </div>

      <div className="mb-2 lg:sticky lg:top-[72px] lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <DayMap
          hotel={hotel ? { at: hotel, name: trip.hotel_name ?? td.hotel } : null}
          stops={mapStops}
          legs={legs}
          routes={routes}
          label={mapLabel + mapTransfers.map((t) => msg.trip.airportWay(t.label)).join("")}
          transfers={mapTransfers}
        />
        <p className="mt-2 text-xs leading-relaxed text-ink-2">{td.caption}</p>

        <SaveMapButton
          points={[
            ...(hotel ? [hotel] : []),
            ...data.places.filter(isMapped).map((p) => [p.lat!, p.lng!] as [number, number]),
          ]}
        />
      </div>

      <div className="lg:col-start-1 lg:row-start-2">
        {transfers.arrive.map((f) => (
          <div key={f.id} className="mt-4">
            <TransferCard state={state} flight={f} kind="arrive" />
          </div>
        ))}
        {stops.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-axis p-6 text-center text-ink-2">
            {td.nothingPlanned}
          </div>
        ) : (
          <DndContext
            id="day-stops"
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={onDragEnd}
          >
            <ol className="mt-4" aria-label={td.stopsOn(dayLabel(day, locale))}>
              <li className="grid grid-cols-[40px_1fr] items-center gap-x-2.5">
                <span className="relative flex items-center justify-center self-stretch">
                  <Segment kind={lineKind[0] ?? "none"} half="bottom" />
                  <span className="font-display relative flex h-7 w-7 items-center justify-center rounded-lg border-[3px] border-surface bg-ink text-sm text-page shadow-sm">
                    H
                  </span>
                </span>
                <div className="py-2.5">
                  <div className="text-sm leading-snug font-medium">
                    {trip.hotel_name ?? td.hotel}
                  </div>
                  <div className="mt-0.5 text-xs text-ink-2">
                    {hotel ? td.startOfDay : td.noHotelLocation}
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
                    sub={stopSub(
                      p,
                      legFor.get(p.id),
                      routes[legFor.get(p.id)?.key ?? ""],
                      td,
                      locale,
                    )}
                    lineIn={lineKind[i]}
                    lineOut={lineKind[i + 1] ?? "none"}
                    onMove={(a, b) => actions.move(day, a, b)}
                    onRemove={(k) => actions.remove(day, k)}
                    days={days}
                    day={day}
                    onMoveDay={(d) => actions.moveToDay(p.id, d)}
                    readOnly={!data.canEdit}
                  />
                ))}
              </SortableContext>
            </ol>
          </DndContext>
        )}

        {data.canEdit && <AddToDay state={state} day={day} />}
        {transfers.leave.map((f) => (
          <div key={f.id} className="mt-4">
            <TransferCard state={state} flight={f} kind="leave" />
          </div>
        ))}
        {gUrl && (
          <a
            className="btn mt-4 h-auto min-h-11 w-full py-2 text-center whitespace-normal"
            href={gUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg
              viewBox="0 0 24 24"
              width={18}
              height={18}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="text-accent"
            >
              <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
            </svg>
            {td.openInGoogle}
          </a>
        )}
        <div className="mt-3">
          <DownloadSheet state={state} />
        </div>
      </div>
    </div>
  );
}
