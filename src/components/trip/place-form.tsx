"use client";
import { useEffect, useRef, useState } from "react";
import { serverError } from "@/i18n/server-errors";
import { createPlace, deletePlace, updatePlace, type PlaceFields } from "@/app/trips/[id]/actions";
import { LocationSearch } from "@/components/location-search";
import { PinPicker } from "@/components/pin-picker";
import { CATEGORY_NAMES } from "@/lib/categories";
import { dayLabelLong, type Place } from "@/lib/trip";
import { PhotoField } from "./photo-field";
import { useI18n } from "@/i18n/client";
import { categoryName } from "@/i18n/categories";
import type { TripState } from "./use-trip-state";

type LocMode = "pin" | "none" | "far";

const input = "field";

export function PlaceForm({
  state,
  placeId,
  onClose,
}: {
  state: TripState;
  /** null = add a new place */
  placeId: string | null;
  onClose: () => void;
}) {
  const { data, setData, say } = state;
  const { locale, t: msg } = useI18n();
  const tp = msg.places;
  const existing = placeId ? (data.places.find((p) => p.id === placeId) ?? null) : null;
  const ref = useRef<HTMLDialogElement>(null);

  const [name, setName] = useState(existing?.name ?? "");
  const [category, setCategory] = useState<string>(existing?.category ?? CATEGORY_NAMES[0]);
  const [description, setDescription] = useState(existing?.description ?? "");
  const [price, setPrice] = useState(
    existing?.cost_usd_pp === null || existing?.cost_usd_pp === undefined
      ? ""
      : String(existing.cost_usd_pp),
  );
  const [note, setNote] = useState(existing?.cost_note ?? "");
  const [mode, setMode] = useState<LocMode>(
    existing?.off_map ? "far" : existing && existing.lat === null ? "none" : "pin",
  );
  const [pin, setPin] = useState(
    existing && existing.lat !== null && existing.lng !== null
      ? { lat: existing.lat, lng: existing.lng }
      : null,
  );
  const [fixed, setFixed] = useState(existing?.fixed_date ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const center =
    data.trip.hotel_lat !== null && data.trip.hotel_lng !== null
      ? { lat: data.trip.hotel_lat, lng: data.trip.hotel_lng }
      : ((data.places.find((p) => p.lat !== null) as { lat: number; lng: number } | undefined) ?? {
          lat: 40.75,
          lng: -73.98,
        });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const p = price.trim() === "" ? null : Number(price.replace(",", "."));
    if (p !== null && !(Number.isFinite(p) && p >= 0 && p <= 100000)) {
      return setError(tp.priceRange);
    }
    if (mode === "pin" && !pin) return setError(tp.needPin);
    const fields: PlaceFields = {
      name: name.trim(),
      category: category as PlaceFields["category"],
      description: description.trim() || null,
      cost_usd_pp: p,
      cost_note: note.trim() || null,
      lat: mode === "pin" && pin ? Math.round(pin.lat * 1e6) / 1e6 : null,
      lng: mode === "pin" && pin ? Math.round(pin.lng * 1e6) / 1e6 : null,
      off_map: mode === "far",
      fixed_date: fixed || null,
    };
    if (!fields.name) return setError(tp.needName);
    setBusy(true);
    const res = existing
      ? await updatePlace(existing.id, fields).catch(() => null)
      : await createPlace(data.trip.id, fields).catch(() => null);
    setBusy(false);
    if (!res || !res.ok)
      return setError(res?.error ? serverError(res.error, locale) : tp.couldNotSave);

    const cur = state.get();
    if (existing) {
      const places = cur.places.map((x) => (x.id === existing.id ? { ...x, ...fields } : x));
      let plan = cur.plan;
      if (fields.fixed_date) {
        plan = Object.fromEntries(
          Object.entries(plan).map(([d, ids]) => [
            d,
            d === fields.fixed_date ? ids : ids.filter((id) => id !== existing.id),
          ]),
        );
      }
      setData({ ...cur, places, plan });
      say(tp.saved, "info");
      close();
    } else {
      const place: Place = {
        ...fields,
        id: res.id,
        trip_id: cur.trip.id,
        slug: null,
        cost_override_usd_pp: null,
        photo_path: null,
        photo_url: null,
        photo_credit: null,
        photo_license: null,
        photo_source_url: null,
        created_at: new Date().toISOString(),
      };
      setData({ ...cur, places: [...cur.places, place] });
      say(tp.added(place.name), "info");
      // Stay open in edit mode so a photo can be added straight away.
      onClose();
      setTimeout(() => state.openEditor(res.id), 0);
    }
  };

  const remove = async () => {
    if (!existing) return;
    setBusy(true);
    const res = await deletePlace(existing.id).catch(() => null);
    setBusy(false);
    if (!res || !res.ok)
      return setError(res && !res.ok ? serverError(res.error, locale) : tp.couldNotDelete);
    const cur = state.get();
    const plan = Object.fromEntries(
      Object.entries(cur.plan).map(([d, ids]) => [d, ids.filter((id) => id !== existing.id)]),
    );
    const votes = { ...cur.votes };
    delete votes[existing.id];
    setData({ ...cur, places: cur.places.filter((p) => p.id !== existing.id), plan, votes });
    say(tp.deleted(existing.name), "info");
    close();
  };

  const close = () => {
    ref.current?.close();
    onClose();
  };

  const live = existing ? state.data.places.find((p) => p.id === existing.id) : null;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="place-form-title"
      className="m-auto max-h-[92dvh] w-[min(560px,calc(100%-24px))] overflow-auto rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-[2px]"
    >
      {confirmDelete && existing ? (
        <div className="flex flex-col gap-4 p-5" role="alertdialog" aria-labelledby="del-title">
          <h2 id="del-title" className="font-display text-2xl">
            {tp.deleteQ(existing.name)}
          </h2>
          <p className="text-sm text-ink-2">{tp.deleteText}</p>
          {error && <p className="text-sm text-bad">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" autoFocus onClick={() => setConfirmDelete(false)} className="btn">
              {tp.keepIt}
            </button>
            <button type="button" onClick={remove} disabled={busy} className="btn btn-danger">
              {busy ? tp.deleting : tp.deletePlace}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={save} className="flex flex-col gap-4 p-5" noValidate>
          <div className="flex items-center justify-between gap-3">
            <h2 id="place-form-title" className="font-display text-2xl">
              {existing ? tp.editPlace : tp.addAPlace}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label={tp.close}
              className="btn btn-ghost w-11 px-0 text-lg"
            >
              ✕
            </button>
          </div>

          <label className="field-label">
            {tp.name}
            <input
              className={input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={200}
              required
            />
          </label>
          <label className="field-label">
            {tp.category}
            <select
              className={input}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORY_NAMES.map((c) => (
                <option key={c} value={c}>
                  {categoryName(c, locale)}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            {tp.description}
            <textarea
              className="field min-h-20"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
            <label className="field-label">
              {tp.pricePerPerson}
              <input
                className={input}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                placeholder={tp.notChecked}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            <label className="field-label">
              {tp.note}
              <input
                className={input}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                placeholder={tp.notePlaceholder}
              />
            </label>
          </div>
          <p className="-mt-2 text-xs text-muted">{tp.priceHint}</p>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium text-ink-2">{tp.location}</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {(
                [
                  ["pin", tp.onTheMap],
                  ["none", tp.noFixedLocation],
                  ["far", tp.tooFar],
                ] as const
              ).map(([v, l]) => (
                <label key={v} className="inline-flex min-h-10 items-center gap-2">
                  <input
                    type="radio"
                    name="loc"
                    value={v}
                    checked={mode === v}
                    onChange={() => setMode(v)}
                    className="h-4 w-4"
                  />
                  {l}
                </label>
              ))}
            </div>
            {mode === "pin" && (
              <>
                <LocationSearch near={center} onPick={(r) => setPin({ lat: r.lat, lng: r.lng })} />
                <PinPicker value={pin} center={center} onChange={setPin} />
                <p className="text-xs text-muted">
                  {pin ? tp.pinAt(pin.lat.toFixed(5), pin.lng.toFixed(5)) : tp.tapToPin}
                </p>
              </>
            )}
          </fieldset>

          <label className="field-label">
            {tp.onlyOneDay}
            <select className={input} value={fixed} onChange={(e) => setFixed(e.target.value)}>
              <option value="">{tp.anyDay}</option>
              {data.days.map((d) => (
                <option key={d} value={d}>
                  {dayLabelLong(d, locale)}
                </option>
              ))}
            </select>
          </label>

          {live ? (
            <PhotoField
              place={live}
              onChange={(patch) => {
                const cur = state.get();
                setData({
                  ...cur,
                  places: cur.places.map((p) => (p.id === live.id ? { ...p, ...patch } : p)),
                });
              }}
            />
          ) : (
            <p className="text-sm text-ink-2">{tp.photoAfterSave}</p>
          )}

          {error && (
            <p role="alert" className="text-sm text-bad">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-grid pt-4">
            {existing ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="btn btn-ghost text-bad"
              >
                {tp.deletePlace}
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={close} className="btn">
                {tp.cancel}
              </button>
              <button type="submit" disabled={busy} className="btn btn-primary px-5">
                {busy ? tp.saving : existing ? tp.save : tp.addPlace}
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
