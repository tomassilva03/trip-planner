/**
 * Database security tests against a running Supabase (local by default).
 * Needs .env.local with the URL, anon key and E2E_USERNAME / E2E_PASSWORD, and the seed loaded.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { beforeAll, describe, expect, it } from "vitest";
import { usernameToEmail } from "@/lib/auth";
import { nodeRealtime } from "@/lib/supabase/node-realtime";
import type { Database } from "@/lib/supabase/types";

config({ path: ".env.local", quiet: true });

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const TABLES = [
  "trips",
  "places",
  "plan_items",
  "votes",
  "budget_items",
  "route_cache",
  "flights",
  "checklist_items",
] as const;

const client = () =>
  createClient<Database>(URL, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: nodeRealtime,
  });

describe("anon key without a session", () => {
  const anon = client();

  it.each(TABLES)("%s returns no rows", async (table) => {
    const { data, error } = await anon.from(table).select("*").limit(5);
    // Either a permission error or an empty list: never data.
    expect(data ?? []).toEqual([]);
    if (error) expect(error.code).toBe("42501");
  });

  it("cannot write", async () => {
    const { error } = await anon
      .from("trips")
      .insert({ name: "x", start_date: "2030-01-01", end_date: "2030-01-02" });
    expect(error).not.toBeNull();
  });

  it("cannot list or read photos", async () => {
    const { data } = await anon.storage.from("place-photos").list();
    expect(data ?? []).toEqual([]);
  });

  it("cannot sign up", async () => {
    const { data, error } = await anon.auth.signUp({
      email: `intruder${Date.now()}@planner.local`,
      password: "a-long-enough-password-123",
    });
    expect(error).not.toBeNull();
    expect(data.user).toBeNull();
  });
});

describe("signed in", () => {
  let db: SupabaseClient<Database>;
  let tripId: string;

  beforeAll(async () => {
    db = client();
    const { error } = await db.auth.signInWithPassword({
      email: usernameToEmail(process.env.E2E_USERNAME ?? "")!,
      password: process.env.E2E_PASSWORD ?? "",
    });
    expect(error).toBeNull();
    const { data } = await db.from("trips").select("id").eq("name", "New York, Feb 2027").single();
    tripId = data!.id;
  });

  it("reads the seeded New York trip", async () => {
    const places = await db.from("places").select("id", { count: "exact" }).eq("trip_id", tripId);
    const plan = await db.from("plan_items").select("id", { count: "exact" }).eq("trip_id", tripId);
    const budget = await db
      .from("budget_items")
      .select("id", { count: "exact" })
      .eq("trip_id", tripId);
    expect(places.count).toBe(39);
    expect(plan.count).toBe(25);
    expect(budget.count).toBe(8);
  });

  it("writes and deletes a vote", async () => {
    const { data: place } = await db
      .from("places")
      .select("id")
      .eq("trip_id", tripId)
      .eq("slug", "met")
      .single();
    const vote = { place_id: place!.id, person: "Tomás", value: 1 };
    expect((await db.from("votes").upsert(vote)).error).toBeNull();
    const { data } = await db
      .from("votes")
      .select("value")
      .eq("place_id", place!.id)
      .eq("person", "Tomás");
    expect(data).toEqual([{ value: 1 }]);
    expect(
      (await db.from("votes").delete().eq("place_id", place!.id).eq("person", "Tomás")).error,
    ).toBeNull();
  });

  it("updates a trip setting", async () => {
    expect((await db.from("trips").update({ buffer_pct: 12 }).eq("id", tripId)).error).toBeNull();
    const { data } = await db.from("trips").select("buffer_pct").eq("id", tripId).single();
    expect(Number(data!.buffer_pct)).toBe(12);
    await db.from("trips").update({ buffer_pct: 10 }).eq("id", tripId);
  });

  it("reads the flights and ticks a checklist item", async () => {
    const flights = await db
      .from("flights")
      .select("leg, from_code, to_code")
      .eq("trip_id", tripId)
      .order("flight_date");
    expect(flights.data).toEqual([
      { leg: "outbound", from_code: "OPO", to_code: "EWR" },
      { leg: "return", from_code: "EWR", to_code: "OPO" },
    ]);
    const { data: item } = await db
      .from("checklist_items")
      .select("id")
      .eq("trip_id", tripId)
      .eq("stage", "before")
      .order("position")
      .limit(1)
      .single();
    expect(
      (await db.from("checklist_items").update({ done: true }).eq("id", item!.id)).error,
    ).toBeNull();
    await db.from("checklist_items").update({ done: false }).eq("id", item!.id);
  });

  it("finds a place's travellers through its trip (used to check votes)", async () => {
    // places and trips are joined twice (trip_id and the cover), so the link is named.
    const { data, error } = await db
      .from("places")
      .select("trip_id, trips!places_trip_id_fkey(travelers)")
      .eq("trip_id", tripId)
      .limit(1)
      .single();
    expect(error).toBeNull();
    expect((data!.trips as { travelers: string[] }).travelers).toEqual(["Tomás", "Inês"]);
  });

  it("refuses an airport code that is not three capital letters", async () => {
    const bad = await db.from("flights").insert({
      trip_id: tripId,
      flight_date: "2027-02-06",
      from_code: "porto",
      depart_time: "08:30",
      to_code: "EWR",
      arrive_time: "15:40",
    });
    expect(bad.error).not.toBeNull();
  });

  it("refuses a cover photo from another trip", async () => {
    const other = await db
      .from("trips")
      .insert({ name: "Cover test", start_date: "2030-01-01", end_date: "2030-01-02" })
      .select("id")
      .single();
    const { data: place } = await db
      .from("places")
      .select("id")
      .eq("trip_id", tripId)
      .limit(1)
      .single();
    const res = await db
      .from("trips")
      .update({ cover_place_id: place!.id })
      .eq("id", other.data!.id);
    expect(res.error?.message).toMatch(/cover photo must be a place of this trip/);
    await db.from("trips").delete().eq("id", other.data!.id);
  });

  it("refuses a game on a day other than its fixed date", async () => {
    const { data: knicks } = await db
      .from("places")
      .select("id")
      .eq("trip_id", tripId)
      .eq("slug", "knicks")
      .single();
    const wrong = await db
      .from("plan_items")
      .insert({ trip_id: tripId, place_id: knicks!.id, day_date: "2027-02-10", position: 9 });
    expect(wrong.error?.message).toMatch(/can only be on 2027-02-09/);
    const outside = await db
      .from("plan_items")
      .insert({ trip_id: tripId, place_id: knicks!.id, day_date: "2027-03-01", position: 9 });
    expect(outside.error).not.toBeNull();
  });

  it("uploads, reads and deletes a photo", async () => {
    const path = `test/${Date.now()}.png`;
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const bucket = db.storage.from("place-photos");
    expect((await bucket.upload(path, png, { contentType: "image/png" })).error).toBeNull();
    const signed = await bucket.createSignedUrl(path, 60);
    expect(signed.data?.signedUrl).toBeTruthy();
    expect((await fetch(signed.data!.signedUrl)).status).toBe(200);
    expect((await bucket.remove([path])).error).toBeNull();
  });
});

/**
 * A view-only login (app_metadata.role = "viewer") reads everything and writes nothing.
 * Needs E2E_VIEWER_USERNAME / E2E_VIEWER_PASSWORD: `npm run create-user -- --e2e-viewer`.
 */
describe("view-only login", () => {
  let viewer: SupabaseClient<Database>;
  let tripId: string;
  let placeId: string;

  beforeAll(async () => {
    viewer = client();
    const { error } = await viewer.auth.signInWithPassword({
      email: usernameToEmail(process.env.E2E_VIEWER_USERNAME ?? "")!,
      password: process.env.E2E_VIEWER_PASSWORD ?? "",
    });
    expect(error).toBeNull();
    const { data } = await viewer
      .from("trips")
      .select("id")
      .eq("name", "New York, Feb 2027")
      .single();
    tripId = data!.id;
    const { data: place } = await viewer
      .from("places")
      .select("id")
      .eq("trip_id", tripId)
      .limit(1)
      .single();
    placeId = place!.id;
  });

  it.each(TABLES)("reads %s", async (table) => {
    const { error } = await viewer.from(table).select("*").limit(1);
    expect(error).toBeNull();
  });

  it("cannot insert", async () => {
    const trip = await viewer
      .from("trips")
      .insert({ name: "Viewer test", start_date: "2030-01-01", end_date: "2030-01-02" });
    expect(trip.error?.code).toBe("42501");
    const vote = await viewer
      .from("votes")
      .insert({ place_id: placeId, person: "Tomás", value: 1 });
    expect(vote.error?.code).toBe("42501");
  });

  it("cannot update or delete (no rows change)", async () => {
    const upd = await viewer
      .from("trips")
      .update({ name: "Changed by a viewer" })
      .eq("id", tripId)
      .select("id");
    expect(upd.data ?? []).toEqual([]);
    const del = await viewer.from("places").delete().eq("id", placeId).select("id");
    expect(del.data ?? []).toEqual([]);
    const { data } = await viewer.from("trips").select("name").eq("id", tripId).single();
    expect(data!.name).toBe("New York, Feb 2027");
  });

  it("can still cache walking routes", async () => {
    const key = `test:viewer:${Date.now()}`;
    const res = await viewer
      .from("route_cache")
      .insert({ key, geojson: { type: "LineString", coordinates: [] } });
    expect(res.error).toBeNull();
  });

  it("cannot upload photos", async () => {
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    );
    const res = await viewer.storage
      .from("place-photos")
      .upload(`test/viewer-${Date.now()}.png`, png, { contentType: "image/png" });
    expect(res.error).not.toBeNull();
  });
});
