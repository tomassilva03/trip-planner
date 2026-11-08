/** Trip domain types and pure helpers shared by server and client. */
import type { Locale } from "@/i18n/locale";
import type { Database } from "./supabase/types";

type Tables = Database["public"]["Tables"];
export type TripRow = Tables["trips"]["Row"];
export type PlaceRow = Tables["places"]["Row"];
export type BudgetItemRow = Tables["budget_items"]["Row"];
export type PlanItemRow = Tables["plan_items"]["Row"];
export type VoteRow = Tables["votes"]["Row"];

/** A place as the client sees it: the row plus a signed photo URL when there is one. */
export type Place = PlaceRow & { photo_url: string | null };

/** Day date (YYYY-MM-DD) -> place ids in order. Every trip day has a key. */
export type Plan = Record<string, string[]>;

/** place id -> traveller name -> 0 none, 1 yes, 2 maybe, 3 no */
export type Votes = Record<string, Record<string, number>>;

export const VOTE_TEXT = ["—", "Yes", "Maybe", "No"] as const;

/** All dates of the trip, inclusive (YYYY-MM-DD). Uses UTC so time zones never shift a day. */
export function tripDays(start: string, end: string): string[] {
  const out: string[] = [];
  const d = new Date(start + "T00:00:00Z");
  const last = new Date(end + "T00:00:00Z");
  while (d <= last && out.length < 400) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

const WD = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  pt: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
};
const MON = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  pt: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
};

/** "Sat 6" (Portuguese: "Sáb 6") */
export function dayLabel(date: string, locale: Locale = "en"): string {
  const d = new Date(date + "T00:00:00Z");
  return `${WD[locale][d.getUTCDay()]} ${d.getUTCDate()}`;
}

/** "Sat 6 Feb" (Portuguese: "Sáb 6 fev") */
export function dayLabelLong(date: string, locale: Locale = "en"): string {
  const d = new Date(date + "T00:00:00Z");
  return `${dayLabel(date, locale)} ${MON[locale][d.getUTCMonth()]}`;
}

/** "Sat 6 to Sat 13 Feb 2027" (Portuguese: "Sáb 6 a Sáb 13 fev 2027") */
export function dateRangeText(start: string, end: string, locale: Locale = "en"): string {
  const a = new Date(start + "T00:00:00Z");
  const b = new Date(end + "T00:00:00Z");
  const sameMonth =
    a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
  const left = sameMonth ? dayLabel(start, locale) : dayLabelLong(start, locale);
  const to = locale === "pt" ? "a" : "to";
  return `${left} ${to} ${dayLabelLong(end, locale)} ${b.getUTCFullYear()}`;
}

/** The couple's own price wins over the listed one. null = no price yet. */
export function effectivePrice(p: Pick<PlaceRow, "cost_override_usd_pp" | "cost_usd_pp">) {
  const v = p.cost_override_usd_pp ?? p.cost_usd_pp;
  return v === null || v === undefined ? null : Number(v);
}

/** Builds the plan from plan_items rows (sorted by position) with a key for every day. */
export function planFromItems(
  days: string[],
  items: Pick<PlanItemRow, "place_id" | "day_date" | "position">[],
): Plan {
  const plan: Plan = Object.fromEntries(days.map((d) => [d, [] as string[]]));
  [...items]
    .sort((a, b) => a.position - b.position)
    .forEach((it) => {
      (plan[it.day_date] ??= []).push(it.place_id);
    });
  return plan;
}

export function votesFromRows(rows: Pick<VoteRow, "place_id" | "person" | "value">[]): Votes {
  const v: Votes = {};
  rows.forEach((r) => {
    (v[r.place_id] ??= {})[r.person] = r.value;
  });
  return v;
}

/** Day a place is planned on, or null. */
export function dayOf(plan: Plan, placeId: string): string | null {
  for (const [d, ids] of Object.entries(plan)) if (ids.includes(placeId)) return d;
  return null;
}

export function canBeOnDay(place: Pick<PlaceRow, "fixed_date">, day: string): boolean {
  return !place.fixed_date || place.fixed_date === day;
}

/** Toggle a place on a day: removes it from any day; adds it to `day` unless it was there. */
export function assignPlace(plan: Plan, placeId: string, day: string): Plan {
  const was = dayOf(plan, placeId);
  const next: Plan = {};
  for (const [d, ids] of Object.entries(plan)) next[d] = ids.filter((id) => id !== placeId);
  if (was !== day) next[day] = [...(next[day] ?? []), placeId];
  return next;
}

export function moveInDay(plan: Plan, day: string, from: number, to: number): Plan {
  const ids = [...(plan[day] ?? [])];
  if (from < 0 || from >= ids.length || to < 0 || to >= ids.length || from === to) return plan;
  const [x] = ids.splice(from, 1);
  ids.splice(to, 0, x);
  return { ...plan, [day]: ids };
}

export function removeFromDay(plan: Plan, day: string, index: number): Plan {
  const ids = [...(plan[day] ?? [])];
  ids.splice(index, 1);
  return { ...plan, [day]: ids };
}

export type StatusFilter = "all" | "off" | "on" | "yes" | "hide";

export function passesFilter(
  p: Pick<PlaceRow, "id" | "name" | "description" | "category">,
  opts: {
    q: string;
    category: string;
    status: StatusFilter;
    onPlan: boolean;
    votes: Record<string, number> | undefined;
    travelers: string[];
  },
): boolean {
  if (opts.category !== "all" && p.category !== opts.category) return false;
  const q = opts.q.trim().toLowerCase();
  if (q && !`${p.name} ${p.description ?? ""}`.toLowerCase().includes(q)) return false;
  const v = opts.travelers.map((t) => opts.votes?.[t] ?? 0);
  if (opts.status === "on" && !opts.onPlan) return false;
  if (opts.status === "off" && opts.onPlan) return false;
  if (opts.status === "yes" && !(v.length > 0 && v.every((x) => x === 1))) return false;
  if (opts.status === "hide" && v.some((x) => x === 3)) return false;
  return true;
}

/** Search link text for a place, e.g. "Top of the Rock New York". */
export const placeQuery = (name: string, city: string | null) => (city ? `${name} ${city}` : name);

export const photosUrl = (name: string, city: string | null) =>
  "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(placeQuery(name, city));

export const mapsUrl = (p: Pick<PlaceRow, "name" | "lat" | "lng">, city: string | null): string =>
  "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(placeQuery(p.name, city));
