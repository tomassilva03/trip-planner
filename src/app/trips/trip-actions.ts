"use server";
/** Create, edit and delete trips and their budget items. All input is validated here. */
import { redirect } from "next/navigation";
import { z } from "zod";
import { spotifyEmbedUrl } from "@/lib/spotify";
import { editorSession } from "@/lib/supabase/server";

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date");
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => s || null)
    .nullable();

const TripInput = z
  .object({
    name: z.string().trim().min(1, "Give the trip a name").max(120),
    city: text(120),
    playlist_url: text(300)
      .optional()
      .refine((s) => !s || spotifyEmbedUrl(s), "Paste a Spotify playlist or album link"),
    start_date: isoDate,
    end_date: isoDate,
    travelers: z
      .array(z.string().trim().min(1).max(60))
      .min(1, "Add at least one traveller")
      .max(8, "Up to 8 travellers"),
    hotel_name: text(200),
    hotel_address: text(300),
    hotel_lat: z.number().finite().min(-90).max(90).nullable(),
    hotel_lng: z.number().finite().min(-180).max(180).nullable(),
    hotel_notes: text(1000),
    hotel_check_in: text(60),
    hotel_check_out: text(60),
    flights: text(2000),
    usd_to_eur: z.number().finite().gt(0, "Rates must be above 0").max(10),
    gbp_to_eur: z.number().finite().gt(0, "Rates must be above 0").max(10),
    buffer_pct: z.number().finite().min(0).max(100),
    food_usd_per_person_day: z.number().finite().min(0).max(10_000),
  })
  .refine((t) => t.end_date >= t.start_date, "The trip must end on or after its first day")
  .refine(
    (t) => Date.parse(t.end_date) - Date.parse(t.start_date) <= 60 * 86_400_000,
    "Trips can be up to 61 days",
  )
  .refine(
    (t) => new Set(t.travelers.map((x) => x.toLowerCase())).size === t.travelers.length,
    "Each traveller needs a different name",
  )
  .refine((t) => (t.hotel_lat === null) === (t.hotel_lng === null), "Hotel location is incomplete");

export type TripFields = z.input<typeof TripInput>;
export type TripResult = { ok: true; id: string } | { ok: false; error: string };

const fail = (error: string) => ({ ok: false as const, error });

/** Every write needs an editor's session (view-only logins are refused). */
const session = editorSession;

/** Creates a trip with its days (from the dates) and a budget, then opens it. */
export async function createTrip(
  fields: TripFields,
  copyBudgetFrom: string | null,
): Promise<TripResult> {
  const parsed = TripInput.safeParse(fields);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form");
  const copyId = copyBudgetFrom ? uuid.safeParse(copyBudgetFrom) : null;
  if (copyId && !copyId.success) return fail("Invalid trip to copy from");
  const db = await session();

  const { data: trip, error } = await db.from("trips").insert(parsed.data).select("id").single();
  if (error) return fail(error.message);

  let items: {
    name: string;
    currency: string;
    unit: number;
    qty: number;
    checked: boolean;
    note: string | null;
    kind: string;
    position: number;
  }[] = [];
  if (copyId?.success) {
    const { data } = await db
      .from("budget_items")
      .select("name, currency, unit, qty, checked, note, kind, position")
      .eq("trip_id", copyId.data)
      .order("position");
    // Copied prices are a starting point, not quotes for the new trip.
    items = (data ?? []).map((b) => ({ ...b, checked: false }));
  }
  if (!items.some((b) => b.kind === "meals")) {
    items.push({
      name: "Meals, per person per day",
      currency: "USD",
      unit: 0,
      qty: 0,
      checked: false,
      note: null,
      kind: "meals",
      position: items.length,
    });
  }
  const ins = await db.from("budget_items").insert(items.map((b) => ({ ...b, trip_id: trip.id })));
  if (ins.error) return fail(ins.error.message);
  redirect(`/trips/${trip.id}?view=places`);
}

/**
 * Saves trip settings. Renamed travellers keep their votes (matched by position);
 * plan items outside new dates are taken off the plan.
 */
export async function updateTrip(tripId: string, fields: TripFields): Promise<TripResult> {
  const id = uuid.safeParse(tripId);
  const parsed = TripInput.safeParse(fields);
  if (!id.success) return fail("Invalid trip");
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form");
  const db = await session();
  const { data: cur } = await db.from("trips").select("travelers").eq("id", id.data).maybeSingle();
  if (!cur) return fail("Trip not found");

  const { data: places } = await db.from("places").select("id").eq("trip_id", id.data);
  const placeIds = (places ?? []).map((p) => p.id);
  const next = parsed.data.travelers;

  if (placeIds.length) {
    // Votes of removed travellers go; renamed ones follow the new name.
    const gone = cur.travelers.filter((_, i) => i >= next.length);
    if (gone.length) {
      await db.from("votes").delete().in("place_id", placeIds).in("person", gone);
    }
    const renames = cur.travelers
      .map((old, i) => [old, next[i]] as const)
      .filter(([old, nu]) => nu !== undefined && old !== nu);
    if (renames.length) {
      // Two steps through temporary names so swaps cannot collide.
      for (const [old] of renames) {
        await db
          .from("votes")
          .update({ person: `~tmp~${old}` })
          .in("place_id", placeIds)
          .eq("person", old);
      }
      for (const [old, nu] of renames) {
        await db
          .from("votes")
          .update({ person: nu })
          .in("place_id", placeIds)
          .eq("person", `~tmp~${old}`);
      }
    }
  }

  const res = await db.from("trips").update(parsed.data).eq("id", id.data);
  if (res.error) return fail(res.error.message);
  await db
    .from("plan_items")
    .delete()
    .eq("trip_id", id.data)
    .or(`day_date.lt.${parsed.data.start_date},day_date.gt.${parsed.data.end_date}`);
  return { ok: true, id: id.data };
}

export async function deleteTrip(tripId: string): Promise<TripResult> {
  const id = uuid.safeParse(tripId);
  if (!id.success) return fail("Invalid trip");
  const db = await session();
  const { data: photos } = await db
    .from("places")
    .select("photo_path")
    .eq("trip_id", id.data)
    .not("photo_path", "is", null);
  const res = await db.from("trips").delete().eq("id", id.data);
  if (res.error) return fail(res.error.message);
  const paths = (photos ?? []).map((p) => p.photo_path!).filter(Boolean);
  if (paths.length) await db.storage.from("place-photos").remove(paths);
  redirect("/");
}

const BudgetItemInput = z.object({
  id: uuid.nullable(),
  trip_id: uuid,
  name: z.string().trim().min(1, "Give the item a name").max(200),
  currency: z.enum(["EUR", "USD", "GBP"]),
  unit: z.number().finite().min(0).max(1_000_000),
  qty: z.number().finite().min(0).max(10_000),
  checked: z.boolean(),
  note: text(1000),
  position: z.number().int().min(0).max(10_000),
});

export type BudgetItemFields = z.input<typeof BudgetItemInput>;

/** Adds or edits one budget item. The meals item keeps its kind. */
export async function saveBudgetItem(fields: BudgetItemFields): Promise<TripResult> {
  const parsed = BudgetItemInput.safeParse(fields);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the item");
  const db = await session();
  const { id, ...row } = parsed.data;
  if (id) {
    const res = await db.from("budget_items").update(row).eq("id", id).eq("trip_id", row.trip_id);
    return res.error ? fail(res.error.message) : { ok: true, id };
  }
  const { data, error } = await db.from("budget_items").insert(row).select("id").single();
  return error ? fail(error.message) : { ok: true, id: data.id };
}

export async function deleteBudgetItem(itemId: string): Promise<TripResult> {
  const id = uuid.safeParse(itemId);
  if (!id.success) return fail("Invalid item");
  const db = await session();
  const res = await db.from("budget_items").delete().eq("id", id.data);
  return res.error ? fail(res.error.message) : { ok: true, id: id.data };
}
