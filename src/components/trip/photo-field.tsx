"use client";
import { useId, useState } from "react";
import { serverError } from "@/i18n/server-errors";
import { removePlacePhoto, uploadPlacePhoto } from "@/app/trips/[id]/photo-actions";
import { useI18n } from "@/i18n/client";
import { CategoryIcon } from "@/components/category-icon";
import { shrinkImage } from "@/lib/image";
import type { Place } from "@/lib/trip";

type PhotoPatch = Pick<
  Place,
  "photo_path" | "photo_url" | "photo_credit" | "photo_license" | "photo_source_url"
>;

/** Shows a place's photo with its credit, and lets the couple upload or remove their own. */
export function PhotoField({
  place,
  onChange,
}: {
  place: Place;
  onChange: (patch: PhotoPatch) => void;
}) {
  const { locale, t: msg } = useI18n();
  const tp = msg.places;
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await shrinkImage(file);
      const form = new FormData();
      form.set("placeId", place.id);
      form.set("photo", blob, "photo.jpg");
      const res = await uploadPlacePhoto(form);
      if (!res.ok) setError(serverError(res.error, locale));
      else
        onChange({
          photo_path: res.photo_path,
          photo_url: res.photo_url,
          photo_credit: "Own photo",
          photo_license: null,
          photo_source_url: null,
        });
    } catch {
      setError(tp.uploadFailed);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError(null);
    const res = await removePlacePhoto(place.id).catch(() => null);
    setBusy(false);
    if (!res || !res.ok)
      return setError(res?.error ? serverError(res.error, locale) : tp.couldNotRemovePhoto);
    onChange({
      photo_path: null,
      photo_url: null,
      photo_credit: null,
      photo_license: null,
      photo_source_url: null,
    });
  };

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-ink-2">{tp.photoLegend}</legend>
      <div className="flex items-center gap-3">
        <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-line bg-grid text-ink-2">
          {place.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={place.photo_url}
              alt={tp.photoOf(place.name)}
              width={112}
              height={80}
              className="h-full w-full object-cover"
            />
          ) : (
            <CategoryIcon category={place.category} size={32} />
          )}
        </div>
        <div className="flex flex-col gap-1.5 text-sm">
          <label
            htmlFor={id}
            className={`btn btn-sm ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}
          >
            {busy ? tp.working : place.photo_url ? tp.replacePhoto : tp.uploadPhoto}
          </label>
          <input
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {place.photo_url && (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="btn btn-sm btn-ghost justify-start text-bad"
            >
              {tp.removePhoto}
            </button>
          )}
        </div>
      </div>
      {place.photo_url && place.photo_credit && (
        <p className="text-xs text-muted">
          {place.photo_credit}
          {place.photo_license ? `, ${place.photo_license}` : ""}
          {place.photo_source_url && (
            <>
              {" · "}
              <a
                href={place.photo_source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="link"
              >
                {tp.source}
              </a>
            </>
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
    </fieldset>
  );
}
