/** Distances, legs, Google Maps links and clash warnings for a day. Pure. */
import { placeQuery, type PlaceRow, type TripRow } from "./trip";

export type LatLng = [number, number];

/** Legs longer than this are drawn dashed and labelled "subway likely". */
export const LONG_LEG_KM = 2.5;

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const r = Math.PI / 180;
  const dLa = (b[0] - a[0]) * r;
  const dLo = (b[1] - a[1]) * r;
  const h =
    Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

type StopPlace = Pick<PlaceRow, "id" | "name" | "lat" | "lng" | "off_map">;

export const isMapped = (p: StopPlace) => p.lat !== null && p.lng !== null && !p.off_map;

export type Leg = { from: LatLng; to: LatLng; km: number; long: boolean; key: string };

const r5 = (n: number) => n.toFixed(5);
export const legKey = (a: LatLng, b: LatLng) =>
  `walk:${r5(a[0])},${r5(a[1])}:${r5(b[0])},${r5(b[1])}`;

export function hotelPoint(trip: Pick<TripRow, "hotel_lat" | "hotel_lng">): LatLng | null {
  return trip.hotel_lat !== null && trip.hotel_lng !== null
    ? [trip.hotel_lat, trip.hotel_lng]
    : null;
}

/** Legs hotel -> stop 1 -> stop 2 ... over the mapped stops (from stop 1 if no hotel). */
export function dayLegs(hotel: LatLng | null, stops: StopPlace[]): Leg[] {
  const pts: LatLng[] = [];
  if (hotel) pts.push(hotel);
  stops.filter(isMapped).forEach((p) => pts.push([p.lat!, p.lng!]));
  const legs: Leg[] = [];
  for (let i = 1; i < pts.length; i++) {
    const km = haversineKm(pts[i - 1], pts[i]);
    legs.push({
      from: pts[i - 1],
      to: pts[i],
      km,
      long: km > LONG_LEG_KM,
      key: legKey(pts[i - 1], pts[i]),
    });
  }
  return legs;
}

/** "Open this day in Google Maps": walking, or transit if any leg is over 2.5 km. */
export function googleDayUrl(
  trip: Pick<TripRow, "hotel_address" | "hotel_lat" | "hotel_lng" | "city">,
  stops: StopPlace[],
  legs: Leg[],
): string | null {
  const mapped = stops.filter(isMapped);
  if (!mapped.length) return null;
  const q = (p: StopPlace) => placeQuery(p.name, trip.city);
  const origin =
    trip.hotel_address ??
    (trip.hotel_lat !== null ? `${trip.hotel_lat},${trip.hotel_lng}` : null) ??
    q(mapped[0]);
  const rest = trip.hotel_address || trip.hotel_lat !== null ? mapped : mapped.slice(1);
  if (!rest.length) return null;
  const last = rest[rest.length - 1];
  const waypoints = rest.slice(0, -1).map(q).join("|");
  const mode = legs.some((l) => l.long) ? "transit" : "walking";
  const params = new URLSearchParams({ api: "1", origin, destination: q(last), travelmode: mode });
  if (waypoints) params.set("waypoints", waypoints);
  return "https://www.google.com/maps/dir/?" + params.toString();
}

/**
 * Known clashes: an event with a fixed date on the same day as a far-away day trip
 * (a place marked off the map), e.g. the Knicks game on the ski day.
 */
/** Each event on the same day as a far-away day trip: { event, trip } names. */
export function dayClashes(stops: Pick<PlaceRow, "name" | "fixed_date" | "off_map">[]) {
  const events = stops.filter((p) => p.fixed_date);
  const trips = stops.filter((p) => p.off_map);
  return events.flatMap((e) => trips.map((t) => ({ event: e.name, trip: t.name })));
}

export function dayWarnings(
  stops: Pick<PlaceRow, "name" | "fixed_date" | "off_map">[],
  otherDays: string[] = [],
): string[] {
  const events = stops.filter((p) => p.fixed_date);
  const trips = stops.filter((p) => p.off_map);
  const out: string[] = [];
  for (const e of events) {
    for (const t of trips) {
      const alt = otherDays.length
        ? ` Move ${t.name} to another day, such as ${otherDays[0]}.`
        : "";
      out.push(
        `${e.name} is on the same day as ${t.name}, which is far from the city. Getting back in time may be tight.${alt}`,
      );
    }
  }
  return out;
}
