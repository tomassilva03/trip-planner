/**
 * Loads a trip from a seed JSON file (default: seed-ny-2027.json).
 *
 *   npm run seed                      add anything missing, never duplicates or overwrites
 *   npm run seed -- --reset           put the trip back exactly as in the seed
 *                                     (places, plan, budget items, rates; clears votes)
 *   npm run seed -- path/to/other.json
 *
 * Uses SUPABASE_SERVICE_ROLE_KEY from .env.local. Run it on your own machine only.
 */
import { readFileSync } from "node:fs";
import { adminClient } from "./lib/admin";

type SeedPlace = {
  slug: string;
  name: string;
  category: string;
  description: string | null;
  cost_usd_pp: number | null;
  cost_note: string | null;
  lat: number | null;
  lng: number | null;
  off_map: boolean;
  fixed_date: string | null;
  planned: { date: string; position: number } | null;
};

type Seed = {
  trip: {
    name: string;
    city?: string;
    start_date: string;
    end_date: string;
    timezone?: string;
    travelers: string[];
    hotel: {
      name: string;
      address: string;
      lat: number;
      lng: number;
      check_in?: string;
      check_out?: string;
      notes?: string;
    };
    flights?: Record<string, string>;
    rates: { usd_to_eur: number; gbp_to_eur: number };
    buffer_pct: number;
    food_usd_per_person_day: number;
  };
  budget_items: {
    name: string;
    currency: "EUR" | "USD" | "GBP";
    unit: number;
    qty: number;
    checked: boolean;
    note?: string;
  }[];
  places: SeedPlace[];
};

const args = process.argv.slice(2);
const reset = args.includes("--reset");
const file = args.find((a) => !a.startsWith("--")) ?? "seed-ny-2027.json";

function flightsText(f?: Record<string, string>): string | null {
  if (!f) return null;
  const label: Record<string, string> = { outbound: "Outbound", return: "Return", note: "Note" };
  return Object.entries(f)
    .map(([k, v]) => `${label[k] ?? k}: ${v}`)
    .join("\n");
}

function check<T>(
  res: { data: T | null; error: { message: string } | null },
  what: string,
): NonNullable<T> {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as NonNullable<T>;
}

async function main() {
  const seed = JSON.parse(readFileSync(file, "utf8")) as Seed;
  const db = adminClient();
  const t = seed.trip;

  const tripRow = {
    name: t.name,
    city: t.city ?? t.name.split(",")[0].trim(),
    start_date: t.start_date,
    end_date: t.end_date,
    timezone: t.timezone ?? "America/New_York",
    travelers: t.travelers,
    hotel_name: t.hotel.name,
    hotel_address: t.hotel.address,
    hotel_lat: t.hotel.lat,
    hotel_lng: t.hotel.lng,
    hotel_notes: t.hotel.notes ?? null,
    hotel_check_in: t.hotel.check_in ?? null,
    hotel_check_out: t.hotel.check_out ?? null,
    flights: flightsText(t.flights),
    usd_to_eur: t.rates.usd_to_eur,
    gbp_to_eur: t.rates.gbp_to_eur,
    buffer_pct: t.buffer_pct,
    food_usd_per_person_day: t.food_usd_per_person_day,
  };

  // 1. Trip: matched on name + start date.
  const found = check(
    await db.from("trips").select("id").eq("name", t.name).eq("start_date", t.start_date).limit(1),
    "find trip",
  );
  let tripId: string;
  if (found.length) {
    tripId = found[0].id;
    if (reset) check(await db.from("trips").update(tripRow).eq("id", tripId), "reset trip");
    else await db.from("trips").update({ city: tripRow.city }).eq("id", tripId).is("city", null);
    console.log(`Trip exists: ${t.name}${reset ? " (reset)" : ""}`);
  } else {
    const ins = await db.from("trips").insert(tripRow).select("id").single();
    if (ins.error) throw new Error(`insert trip: ${ins.error.message}`);
    tripId = ins.data.id;
    console.log(`Created trip: ${t.name}`);
  }

  // 2. Places: matched on (trip, slug).
  const existing = check(
    await db.from("places").select("id, slug").eq("trip_id", tripId),
    "list places",
  );
  const idBySlug = new Map(existing.map((p) => [p.slug, p.id]));
  // created_at follows the seed order so places list in that order within a category.
  const base = Date.parse("2026-01-01T00:00:00Z");
  const placeRow = (p: SeedPlace) => ({
    trip_id: tripId,
    created_at: new Date(base + seed.places.indexOf(p) * 1000).toISOString(),
    slug: p.slug,
    name: p.name,
    category: p.category,
    description: p.description,
    cost_usd_pp: p.cost_usd_pp,
    cost_note: p.cost_note,
    lat: p.lat,
    lng: p.lng,
    off_map: p.off_map,
    fixed_date: p.fixed_date,
  });
  const missing = seed.places.filter((p) => !idBySlug.has(p.slug));
  if (missing.length) {
    const rows = check(
      await db.from("places").insert(missing.map(placeRow)).select("id, slug"),
      "insert places",
    );
    rows.forEach((r) => idBySlug.set(r.slug, r.id));
  }
  if (reset) {
    for (const p of seed.places) {
      check(
        await db
          .from("places")
          .update({ ...placeRow(p), cost_override_usd_pp: null })
          .eq("id", idBySlug.get(p.slug)!),
        `reset place ${p.slug}`,
      );
    }
  }
  console.log(`Places: ${seed.places.length} in seed, ${missing.length} added`);

  // 3. Plan items: only for seed places that are not planned yet (or all, on reset).
  const seedIds = seed.places.map((p) => idBySlug.get(p.slug)!);
  if (reset) {
    check(await db.from("plan_items").delete().in("place_id", seedIds), "clear plan");
    check(await db.from("votes").delete().in("place_id", seedIds), "clear votes");
  }
  const planned = check(
    await db.from("plan_items").select("place_id").eq("trip_id", tripId),
    "list plan",
  );
  const plannedSet = new Set(planned.map((r) => r.place_id));
  const newItems = seed.places
    .filter((p) => p.planned && !plannedSet.has(idBySlug.get(p.slug)!))
    // Only places that were just created get their starting day, so a place the couple
    // took off the plan stays off it.
    .filter((p) => reset || missing.includes(p))
    .map((p) => ({
      trip_id: tripId,
      place_id: idBySlug.get(p.slug)!,
      day_date: p.planned!.date,
      position: p.planned!.position,
    }));
  if (newItems.length) check(await db.from("plan_items").insert(newItems), "insert plan");
  console.log(`Plan: ${newItems.length} items added`);

  // 4. Budget items: added when the trip has none (or replaced, on reset).
  const budget = check(
    await db.from("budget_items").select("id").eq("trip_id", tripId),
    "list budget",
  );
  if (reset && budget.length) {
    check(await db.from("budget_items").delete().eq("trip_id", tripId), "clear budget");
  }
  if (reset || budget.length === 0) {
    const rows = seed.budget_items.map((b, i) => {
      const meals = /^meals\b/i.test(b.name);
      return {
        trip_id: tripId,
        name: b.name,
        currency: b.currency,
        unit: b.unit,
        qty: b.qty,
        checked: b.checked,
        note: meals ? null : (b.note ?? null),
        kind: meals ? "meals" : "fixed",
        position: i,
      };
    });
    check(await db.from("budget_items").insert(rows), "insert budget");
    console.log(`Budget: ${rows.length} items added`);
  } else {
    console.log(`Budget: ${budget.length} items already there, left alone`);
  }

  const counts = await Promise.all(
    (["places", "plan_items", "budget_items"] as const).map(async (tbl) => {
      const r = await db
        .from(tbl)
        .select("*", { count: "exact", head: true })
        .eq("trip_id", tripId);
      return `${tbl}=${r.count}`;
    }),
  );
  console.log(`Done. ${counts.join(", ")}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
