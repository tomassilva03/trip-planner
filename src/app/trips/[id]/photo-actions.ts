"use server";
import { z } from "zod";
import { PHOTO_BUCKET } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

export type PhotoResult =
  { ok: true; photo_path: string | null; photo_url: string | null } | { ok: false; error: string };

const MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_URL_TTL_S = 60 * 60 * 24 * 7;

/** Real image type from the first bytes; never trust the file name or browser type. */
function sniff(b: Uint8Array): { mime: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
    return { mime: "image/png", ext: "png" };
  if (
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  )
    return { mime: "image/webp", ext: "webp" };
  return null;
}

async function session() {
  const db = await createClient();
  const { data } = await db.auth.getClaims();
  if (!data?.claims?.sub) throw new Error("Not signed in");
  return db;
}

/** Uploads the couple's own photo for a place (replaces any previous one). */
export async function uploadPlacePhoto(form: FormData): Promise<PhotoResult> {
  const placeId = z.string().uuid().safeParse(form.get("placeId"));
  const file = form.get("photo");
  if (!placeId.success || !(file instanceof File)) return { ok: false, error: "No photo chosen" };
  if (file.size === 0 || file.size > MAX_BYTES) {
    return { ok: false, error: "Photos must be under 5 MB" };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return { ok: false, error: "Use a JPEG, PNG or WebP photo" };

  const db = await session();
  const { data: place } = await db
    .from("places")
    .select("id, trip_id, photo_path")
    .eq("id", placeId.data)
    .maybeSingle();
  if (!place) return { ok: false, error: "Place not found" };

  const path = `${place.trip_id}/${place.id}-${Date.now()}.${kind.ext}`;
  const bucket = db.storage.from(PHOTO_BUCKET);
  const up = await bucket.upload(path, bytes, {
    contentType: kind.mime,
    cacheControl: "31536000",
  });
  if (up.error) return { ok: false, error: up.error.message };

  const upd = await db
    .from("places")
    .update({
      photo_path: path,
      photo_credit: "Own photo",
      photo_license: null,
      photo_source_url: null,
    })
    .eq("id", place.id);
  if (upd.error) {
    await bucket.remove([path]);
    return { ok: false, error: upd.error.message };
  }
  if (place.photo_path && place.photo_path !== path) await bucket.remove([place.photo_path]);
  const signed = await bucket.createSignedUrl(path, PHOTO_URL_TTL_S);
  return { ok: true, photo_path: path, photo_url: signed.data?.signedUrl ?? null };
}

/** Removes a place's photo; the card goes back to the category illustration. */
export async function removePlacePhoto(placeId: string): Promise<PhotoResult> {
  const id = z.string().uuid().safeParse(placeId);
  if (!id.success) return { ok: false, error: "Invalid place" };
  const db = await session();
  const { data: place } = await db
    .from("places")
    .select("photo_path")
    .eq("id", id.data)
    .maybeSingle();
  if (!place) return { ok: false, error: "Place not found" };
  const upd = await db
    .from("places")
    .update({ photo_path: null, photo_credit: null, photo_license: null, photo_source_url: null })
    .eq("id", id.data);
  if (upd.error) return { ok: false, error: upd.error.message };
  if (place.photo_path) await db.storage.from(PHOTO_BUCKET).remove([place.photo_path]);
  return { ok: true, photo_path: null, photo_url: null };
}
