"use server";
/**
 * Writes for the trip page. Every input is validated here; the database adds its own
 * checks (constraints, the plan-item trigger) and RLS.
 */
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { ok: true } | { ok: false; error: string };

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const price = z.number().finite().min(0).max(100_000).nullable();

const fail = (error: string) => ({ ok: false as const, error });
const done = (res: { error: { message: string } | null }): ActionResult =>
  res.error ? fail(res.error.message) : { ok: true };

async function session() {
  const db = await createClient();
  const { data } = await db.auth.getClaims();
  if (!data?.claims?.sub) throw new Error("Not signed in");
  return db;
}

const DaysInput = z.object({
  tripId: uuid,
  /** Full new order for each changed day. */
  days: z.array(z.object({ date: isoDate, placeIds: z.array(uuid).max(200) })).max(400),
  /** Places taken off the plan. */
  removed: z.array(uuid).max(500),
});

/** Saves the order of one or more days, and removes places from the plan. */
export async function saveDays(input: z.infer<typeof DaysInput>): Promise<ActionResult> {
  const parsed = DaysInput.safeParse(input);
  if (!parsed.success) return fail("Invalid plan change");
  const { tripId, days, removed } = parsed.data;
  const db = await session();

  const all = [...removed, ...days.flatMap((d) => d.placeIds)];
  if (new Set(days.flatMap((d) => d.placeIds)).size !== days.flatMap((d) => d.placeIds).length) {
    return fail("A place can only be on one day");
  }
  if (all.length) {
    const { data, error } = await db
      .from("places")
      .select("id")
      .eq("trip_id", tripId)
      .in("id", all);
    if (error) return fail(error.message);
    if (new Set(data.map((p) => p.id)).size !== new Set(all).size) {
      return fail("Place not in this trip");
    }
  }
  if (removed.length) {
    const res = await db.from("plan_items").delete().eq("trip_id", tripId).in("place_id", removed);
    if (res.error) return fail(res.error.message);
  }
  const rows = days.flatMap((d) =>
    d.placeIds.map((place_id, position) => ({
      trip_id: tripId,
      place_id,
      day_date: d.date,
      position,
    })),
  );
  if (rows.length) {
    return done(await db.from("plan_items").upsert(rows, { onConflict: "place_id" }));
  }
  return { ok: true };
}

const VoteInput = z.object({
  placeId: uuid,
  person: z.string().min(1).max(60),
  value: z.number().int().min(0).max(3),
});

export async function setVote(input: z.infer<typeof VoteInput>): Promise<ActionResult> {
  const parsed = VoteInput.safeParse(input);
  if (!parsed.success) return fail("Invalid vote");
  const { placeId, person, value } = parsed.data;
  const db = await session();
  const { data: place } = await db
    .from("places")
    // Two links join places and trips (trip_id, and the trip's cover): name the one meant.
    .select("trip_id, trips!places_trip_id_fkey(travelers)")
    .eq("id", placeId)
    .maybeSingle();
  const travelers = (place?.trips as { travelers: string[] } | null)?.travelers ?? [];
  if (!travelers.includes(person)) return fail("Unknown traveller");
  return done(
    await db
      .from("votes")
      .upsert({ place_id: placeId, person, value }, { onConflict: "place_id,person" }),
  );
}

const PriceInput = z.object({ placeId: uuid, price });

/** Sets the couple's own price per person in USD (null clears it). */
export async function setPriceOverride(input: z.infer<typeof PriceInput>): Promise<ActionResult> {
  const parsed = PriceInput.safeParse(input);
  if (!parsed.success) return fail("Enter a price from 0 to 100,000");
  const db = await session();
  return done(
    await db
      .from("places")
      .update({ cost_override_usd_pp: parsed.data.price })
      .eq("id", parsed.data.placeId),
  );
}

const RatesInput = z.object({
  tripId: uuid,
  usd_to_eur: z.number().finite().gt(0).max(10).optional(),
  gbp_to_eur: z.number().finite().gt(0).max(10).optional(),
  food_usd_per_person_day: z.number().finite().min(0).max(10_000).optional(),
  buffer_pct: z.number().finite().min(0).max(100).optional(),
});

/** Currency rates, meals per day and buffer: the numbers the budget depends on. */
export async function updateTripNumbers(input: z.infer<typeof RatesInput>): Promise<ActionResult> {
  const parsed = RatesInput.safeParse(input);
  if (!parsed.success) return fail("Check the numbers: rates above 0, buffer 0 to 100");
  const { tripId, ...patch } = parsed.data;
  if (!Object.keys(patch).length) return { ok: true };
  const db = await session();
  return done(await db.from("trips").update(patch).eq("id", tripId));
}

const CATEGORY_NAMES = [
  "Views & landmarks",
  "Parks & walks",
  "Museums",
  "Food",
  "Shopping",
  "Nightlife",
  "Games & shows",
  "Activities",
] as const;

const PlaceInput = z
  .object({
    name: z.string().trim().min(1, "Give the place a name").max(200),
    category: z.enum(CATEGORY_NAMES),
    description: z.string().trim().max(2000).nullable(),
    cost_usd_pp: price,
    cost_note: z.string().trim().max(1000).nullable(),
    lat: z.number().finite().min(-90).max(90).nullable(),
    lng: z.number().finite().min(-180).max(180).nullable(),
    off_map: z.boolean(),
    fixed_date: isoDate.nullable(),
  })
  .refine((p) => (p.lat === null) === (p.lng === null), "Location needs both coordinates");

export type PlaceFields = z.infer<typeof PlaceInput>;
export type PlaceResult = { ok: true; id: string } | { ok: false; error: string };

const blankToNull = (p: PlaceFields): PlaceFields => ({
  ...p,
  description: p.description || null,
  cost_note: p.cost_note || null,
});

async function checkFixedDate(
  db: Awaited<ReturnType<typeof session>>,
  tripId: string,
  fixed: string | null,
) {
  if (!fixed) return null;
  const { data: t } = await db
    .from("trips")
    .select("start_date, end_date")
    .eq("id", tripId)
    .maybeSingle();
  if (!t) return "Trip not found";
  if (fixed < t.start_date || fixed > t.end_date) return "The fixed date must be a trip day";
  return null;
}

export async function createPlace(tripId: string, fields: PlaceFields): Promise<PlaceResult> {
  const id = uuid.safeParse(tripId);
  const parsed = PlaceInput.safeParse(fields);
  if (!id.success) return fail("Invalid trip");
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form");
  const db = await session();
  const bad = await checkFixedDate(db, id.data, parsed.data.fixed_date);
  if (bad) return fail(bad);
  const { data, error } = await db
    .from("places")
    .insert({ ...blankToNull(parsed.data), trip_id: id.data })
    .select("id")
    .single();
  if (error) return fail(error.message);
  return { ok: true, id: data.id };
}

export async function updatePlace(placeId: string, fields: PlaceFields): Promise<PlaceResult> {
  const id = uuid.safeParse(placeId);
  const parsed = PlaceInput.safeParse(fields);
  if (!id.success) return fail("Invalid place");
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form");
  const db = await session();
  const { data: cur } = await db.from("places").select("trip_id").eq("id", id.data).maybeSingle();
  if (!cur) return fail("Place not found");
  const bad = await checkFixedDate(db, cur.trip_id, parsed.data.fixed_date);
  if (bad) return fail(bad);
  // A new fixed date takes the place off any other day.
  if (parsed.data.fixed_date) {
    await db
      .from("plan_items")
      .delete()
      .eq("place_id", id.data)
      .neq("day_date", parsed.data.fixed_date);
  }
  const res = await db.from("places").update(blankToNull(parsed.data)).eq("id", id.data);
  return res.error ? fail(res.error.message) : { ok: true, id: id.data };
}

export async function deletePlace(placeId: string): Promise<ActionResult> {
  const id = uuid.safeParse(placeId);
  if (!id.success) return fail("Invalid place");
  const db = await session();
  const { data: cur } = await db
    .from("places")
    .select("photo_path")
    .eq("id", id.data)
    .maybeSingle();
  const res = await db.from("places").delete().eq("id", id.data);
  if (res.error) return fail(res.error.message);
  if (cur?.photo_path) await db.storage.from("place-photos").remove([cur.photo_path]);
  return { ok: true };
}
