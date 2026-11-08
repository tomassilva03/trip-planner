"use server";
/**
 * Writes for the Travel tab: flights, the shared checklists and the cover photo.
 * Every input is validated here; the database adds its own checks and RLS.
 */
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

type Result = { ok: true } | { ok: false; error: string };
type IdResult = { ok: true; id: string } | { ok: false; error: string };

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Write times as 08:30");
const airport = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Airport codes have three letters, like OPO or EWR");
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => (v ? v : null));

const fail = (error: string) => ({ ok: false as const, error });
const done = (res: { error: { message: string } | null }): Result =>
  res.error ? fail(res.error.message) : { ok: true };

async function session() {
  const db = await createClient();
  const { data } = await db.auth.getClaims();
  if (!data?.claims?.sub) throw new Error("Not signed in");
  return db;
}

const FlightInput = z.object({
  tripId: uuid,
  id: uuid.nullable(),
  leg: z.enum(["outbound", "return", "other"]),
  flight_date: isoDate,
  airline: optText(60),
  flight_number: optText(12),
  from_code: airport,
  from_name: optText(80),
  depart_time: time,
  to_code: airport,
  to_name: optText(80),
  arrive_time: time,
  arrive_day_offset: z.number().int().min(0).max(2),
  stops: optText(120),
  booking_ref: optText(20),
  note: optText(500),
});
export type FlightFields = z.input<typeof FlightInput>;

/** Adds a flight (id null) or saves changes to one. */
export async function saveFlight(input: FlightFields): Promise<IdResult> {
  const parsed = FlightInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the flight");
  const { tripId, id, ...row } = parsed.data;
  const db = await session();
  if (id) {
    const res = await db.from("flights").update(row).eq("id", id).eq("trip_id", tripId);
    return res.error ? fail(res.error.message) : { ok: true, id };
  }
  const res = await db
    .from("flights")
    .insert({ ...row, trip_id: tripId })
    .select("id")
    .single();
  return res.error ? fail(res.error.message) : { ok: true, id: res.data.id };
}

export async function deleteFlight(input: { tripId: string; id: string }): Promise<Result> {
  const p = z.object({ tripId: uuid, id: uuid }).safeParse(input);
  if (!p.success) return fail("Invalid flight");
  const db = await session();
  return done(await db.from("flights").delete().eq("id", p.data.id).eq("trip_id", p.data.tripId));
}

const stage = z.enum(["before", "outbound", "arrival", "return"]);
const itemText = z.string().trim().min(1, "Write the item").max(300);

export async function addChecklistItem(input: {
  tripId: string;
  stage: string;
  text: string;
}): Promise<IdResult> {
  const p = z.object({ tripId: uuid, stage, text: itemText }).safeParse(input);
  if (!p.success) return fail(p.error.issues[0]?.message ?? "Check the item");
  const db = await session();
  const { data: last } = await db
    .from("checklist_items")
    .select("position")
    .eq("trip_id", p.data.tripId)
    .eq("stage", p.data.stage)
    .order("position", { ascending: false })
    .limit(1);
  const res = await db
    .from("checklist_items")
    .insert({
      trip_id: p.data.tripId,
      stage: p.data.stage,
      text: p.data.text,
      position: (last?.[0]?.position ?? -1) + 1,
    })
    .select("id")
    .single();
  return res.error ? fail(res.error.message) : { ok: true, id: res.data.id };
}

export async function setChecklistDone(input: {
  tripId: string;
  id: string;
  done: boolean;
}): Promise<Result> {
  const p = z.object({ tripId: uuid, id: uuid, done: z.boolean() }).safeParse(input);
  if (!p.success) return fail("Invalid item");
  const db = await session();
  return done(
    await db
      .from("checklist_items")
      .update({ done: p.data.done })
      .eq("id", p.data.id)
      .eq("trip_id", p.data.tripId),
  );
}

export async function deleteChecklistItem(input: { tripId: string; id: string }): Promise<Result> {
  const p = z.object({ tripId: uuid, id: uuid }).safeParse(input);
  if (!p.success) return fail("Invalid item");
  const db = await session();
  return done(
    await db.from("checklist_items").delete().eq("id", p.data.id).eq("trip_id", p.data.tripId),
  );
}

/** Chooses the place whose photo heads the trip (null = pick one automatically). */
export async function setCover(input: { tripId: string; placeId: string | null }): Promise<Result> {
  const p = z.object({ tripId: uuid, placeId: uuid.nullable() }).safeParse(input);
  if (!p.success) return fail("Invalid photo");
  const db = await session();
  return done(
    await db.from("trips").update({ cover_place_id: p.data.placeId }).eq("id", p.data.tripId),
  );
}
