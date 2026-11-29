import "server-only";
import { isViewer } from "./auth";
import { computeBudget } from "./budget";
import { createClient } from "./supabase/server";
import { sortFlights, type ChecklistItem, type FlightRow } from "./travel";
import {
  planFromItems,
  tripDays,
  votesFromRows,
  type BudgetItemRow,
  type Place,
  type Plan,
  type TripRow,
  type Votes,
} from "./trip";

export const PHOTO_BUCKET = "place-photos";
/** Signed photo URLs last a week so photos still show from the offline cache. */
const PHOTO_URL_TTL_S = 60 * 60 * 24 * 7;

export type TripData = {
  trip: TripRow;
  days: string[];
  places: Place[];
  plan: Plan;
  votes: Votes;
  budgetItems: BudgetItemRow[];
  flights: FlightRow[];
  checklist: ChecklistItem[];
  /** False for a view-only login: the page shows the trip without its edit controls. */
  canEdit: boolean;
};

export type TripSummary = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  places: number;
  planned: number;
  total: number;
  /** Signed URL of the cover photo, if the trip has one. */
  cover: string | null;
};

const num = <T extends Record<string, unknown>>(row: T, keys: (keyof T)[]): T => {
  const out = { ...row };
  keys.forEach((k) => {
    if (out[k] !== null && out[k] !== undefined) out[k] = Number(out[k]) as T[keyof T];
  });
  return out;
};

export async function loadTrip(id: string): Promise<TripData | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await createClient();
  const { data: auth } = await db.auth.getClaims();
  const { data: trip } = await db.from("trips").select("*").eq("id", id).maybeSingle();
  if (!trip) return null;

  const [places, plan, budget, flights, checklist] = await Promise.all([
    db.from("places").select("*").eq("trip_id", id).order("created_at").order("name"),
    db.from("plan_items").select("place_id, day_date, position").eq("trip_id", id),
    db.from("budget_items").select("*").eq("trip_id", id).order("position"),
    db.from("flights").select("*").eq("trip_id", id),
    db.from("checklist_items").select("*").eq("trip_id", id).order("stage").order("position"),
  ]);
  const placeRows = places.data ?? [];
  const ids = placeRows.map((p) => p.id);
  const votes = ids.length
    ? await db.from("votes").select("place_id, person, value").in("place_id", ids)
    : { data: [] };

  // One batch request for every photo's signed URL.
  const paths = placeRows.map((p) => p.photo_path).filter((p): p is string => !!p);
  const urlByPath = new Map<string, string>();
  if (paths.length) {
    const { data } = await db.storage.from(PHOTO_BUCKET).createSignedUrls(paths, PHOTO_URL_TTL_S);
    data?.forEach((d) => d.path && d.signedUrl && urlByPath.set(d.path, d.signedUrl));
  }

  const days = tripDays(trip.start_date, trip.end_date);
  return {
    trip: num(trip, ["usd_to_eur", "gbp_to_eur", "buffer_pct", "food_usd_per_person_day"]),
    days,
    places: placeRows.map((p) => ({
      ...num(p, ["cost_usd_pp", "cost_override_usd_pp"]),
      photo_url: p.photo_path ? (urlByPath.get(p.photo_path) ?? null) : null,
    })),
    plan: planFromItems(days, plan.data ?? []),
    votes: votesFromRows(votes.data ?? []),
    budgetItems: (budget.data ?? []).map((b) => num(b, ["unit", "qty"])),
    flights: sortFlights(flights.data ?? []),
    checklist: checklist.data ?? [],
    canEdit: !isViewer(auth?.claims),
  };
}

export async function listTrips(): Promise<TripSummary[]> {
  const db = await createClient();
  const [trips, places, plan, budget] = await Promise.all([
    db.from("trips").select("*").order("start_date", { ascending: false }),
    db
      .from("places")
      .select("id, trip_id, name, category, cost_usd_pp, cost_override_usd_pp, photo_path"),
    db.from("plan_items").select("trip_id, place_id, day_date, position"),
    db.from("budget_items").select("*"),
  ]);
  // Cover photo per trip: the chosen place, else the first landmark with a photo.
  const coverPath = new Map<string, string>();
  for (const t of trips.data ?? []) {
    const tp = (places.data ?? []).filter((p) => p.trip_id === t.id && p.photo_path);
    const pick =
      tp.find((p) => p.id === t.cover_place_id) ??
      tp.find((p) => p.category === "Views & landmarks") ??
      tp[0];
    if (pick?.photo_path) coverPath.set(t.id, pick.photo_path);
  }
  const coverUrl = new Map<string, string>();
  if (coverPath.size) {
    const { data } = await db.storage
      .from(PHOTO_BUCKET)
      .createSignedUrls([...new Set(coverPath.values())], PHOTO_URL_TTL_S);
    data?.forEach((d) => d.path && d.signedUrl && coverUrl.set(d.path, d.signedUrl));
  }

  return (trips.data ?? []).map((t) => {
    const tp = (places.data ?? []).filter((p) => p.trip_id === t.id);
    const items = (plan.data ?? []).filter((p) => p.trip_id === t.id);
    const days = tripDays(t.start_date, t.end_date);
    const b = computeBudget(
      num(t, ["usd_to_eur", "gbp_to_eur", "buffer_pct", "food_usd_per_person_day"]),
      (budget.data ?? []).filter((x) => x.trip_id === t.id).map((x) => num(x, ["unit", "qty"])),
      tp.map((p) => num(p, ["cost_usd_pp", "cost_override_usd_pp"])),
      planFromItems(days, items),
    );
    return {
      id: t.id,
      name: t.name,
      start_date: t.start_date,
      end_date: t.end_date,
      places: tp.length,
      planned: items.length,
      total: b.total,
      cover: coverUrl.get(coverPath.get(t.id) ?? "") ?? null,
    };
  });
}
