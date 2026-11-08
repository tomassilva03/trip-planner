/** Flights, checklists and the trip's cover: types and pure helpers shared by server and client. */
import type { Database } from "./supabase/types";
import type { Place, TripRow } from "./trip";

type Tables = Database["public"]["Tables"];
export type FlightRow = Tables["flights"]["Row"];
export type ChecklistItem = Tables["checklist_items"]["Row"];

export const STAGES = [
  { id: "before", label: "Before the trip" },
  { id: "outbound", label: "Flying out" },
  { id: "arrival", label: "Arriving" },
  { id: "return", label: "Going home" },
] as const;
export type Stage = (typeof STAGES)[number]["id"];

export const LEGS = [
  { id: "outbound", label: "Flight out" },
  { id: "return", label: "Flight home" },
  { id: "other", label: "Other flight" },
] as const;
export type Leg = (typeof LEGS)[number]["id"];

export const legLabel = (leg: string) => LEGS.find((l) => l.id === leg)?.label ?? "Flight";

/** "08:30:00" or "08:30" -> "08:30". */
export const hhmm = (t: string) => t.slice(0, 5);

/** Flights in the order they happen. */
export function sortFlights<T extends Pick<FlightRow, "flight_date" | "depart_time">>(f: T[]): T[] {
  return [...f].sort(
    (a, b) =>
      a.flight_date.localeCompare(b.flight_date) || a.depart_time.localeCompare(b.depart_time),
  );
}

/** The first flight on or after today, or null once they have all flown. */
export function nextFlight<T extends Pick<FlightRow, "flight_date" | "depart_time">>(
  flights: T[],
  today: string,
): T | null {
  return sortFlights(flights).find((f) => f.flight_date >= today) ?? null;
}

/** Whole days from one ISO date to another (UTC, so time zones never shift it). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Where today is relative to the trip: before, during (day n of total) or after. */
export type TripMoment =
  | { kind: "before"; days: number }
  | { kind: "during"; day: number; of: number }
  | { kind: "after" };

export function tripMoment(start: string, end: string, today: string): TripMoment {
  if (today < start) return { kind: "before", days: daysBetween(today, start) };
  if (today > end) return { kind: "after" };
  return { kind: "during", day: daysBetween(start, today) + 1, of: daysBetween(start, end) + 1 };
}

export function momentText(m: TripMoment): string {
  if (m.kind === "before") return m.days === 1 ? "Tomorrow" : `In ${m.days} days`;
  if (m.kind === "during") return `Day ${m.day} of ${m.of}`;
  return "Trip over";
}

/** Today's date (YYYY-MM-DD) in a time zone, e.g. the trip's. */
export function todayIn(timeZone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/** The photo that heads the trip: the chosen place, else the first landmark with a photo. */
export function coverPlace(trip: Pick<TripRow, "cover_place_id">, places: Place[]): Place | null {
  const chosen = places.find((p) => p.id === trip.cover_place_id && p.photo_url);
  if (chosen) return chosen;
  return (
    places.find((p) => p.photo_url && p.category === "Views & landmarks") ??
    places.find((p) => p.photo_url) ??
    null
  );
}

/** "3 of 6 done" style counts per stage, in stage order. */
export function checklistProgress(items: Pick<ChecklistItem, "stage" | "done">[]) {
  return STAGES.map((s) => {
    const of = items.filter((i) => i.stage === s.id);
    return { ...s, done: of.filter((i) => i.done).length, total: of.length };
  });
}
