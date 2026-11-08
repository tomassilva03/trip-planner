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

const fail = (error: string): ActionResult => ({ ok: false, error });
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
    .select("trip_id, trips(travelers)")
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
