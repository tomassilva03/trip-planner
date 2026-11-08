"use client";
import { useEffect, useRef, useState } from "react";
import { createPlace, deletePlace, updatePlace, type PlaceFields } from "@/app/trips/[id]/actions";
import { LocationSearch } from "@/components/location-search";
import { PinPicker } from "@/components/pin-picker";
import { CATEGORY_NAMES } from "@/lib/categories";
import { dayLabelLong, type Place } from "@/lib/trip";
import { PhotoField } from "./photo-field";
import type { TripState } from "./use-trip-state";

type LocMode = "pin" | "none" | "far";

const input = "h-11 w-full rounded-lg border border-line bg-surface px-3 text-ink";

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
      return setError("Price must be a number from 0 to 100,000, or empty if not checked.");
    }
    if (mode === "pin" && !pin)
      return setError("Search for the place or tap the map to drop a pin.");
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
    if (!fields.name) return setError("Give the place a name.");
    setBusy(true);
    const res = existing
      ? await updatePlace(existing.id, fields).catch(() => null)
      : await createPlace(data.trip.id, fields).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) return setError(res?.error ?? "Could not save. Check the connection.");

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
      say("Place saved.", "info");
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
      say(`${place.name} added. You can add a photo now.`, "info");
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
    if (!res || !res.ok) return setError(res && !res.ok ? res.error : "Could not delete.");
    const cur = state.get();
    const plan = Object.fromEntries(
      Object.entries(cur.plan).map(([d, ids]) => [d, ids.filter((id) => id !== existing.id)]),
    );
    const votes = { ...cur.votes };
    delete votes[existing.id];
    setData({ ...cur, places: cur.places.filter((p) => p.id !== existing.id), plan, votes });
    say(`${existing.name} deleted.`, "info");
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
      className="m-auto max-h-[92dvh] w-[min(560px,calc(100%-24px))] overflow-auto rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/50"
    >
      {confirmDelete && existing ? (
        <div className="flex flex-col gap-4 p-5" role="alertdialog" aria-labelledby="del-title">
          <h2 id="del-title" className="text-lg font-semibold">
            Delete {existing.name}?
          </h2>
          <p className="text-sm text-ink-2">
            This removes it from the plan, deletes both votes and its photo. It cannot be undone.
          </p>
          {error && <p className="text-sm text-bad">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setConfirmDelete(false)}
              className="h-11 rounded-lg border border-line px-4 hover:bg-grid"
            >
              Keep it
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="h-11 rounded-lg bg-bad px-4 font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Deleting…" : "Delete place"}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={save} className="flex flex-col gap-4 p-5" noValidate>
          <div className="flex items-center justify-between gap-3">
            <h2 id="place-form-title" className="text-lg font-semibold">
              {existing ? "Edit place" : "Add a place"}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="h-10 w-10 rounded-lg text-xl hover:bg-grid"
            >
              ✕
            </button>
          </div>

          <label className="flex flex-col gap-1 text-sm text-ink-2">
            Name
            <input
              className={input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={200}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-ink-2">
            Category
            <select
              className={input}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORY_NAMES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm text-ink-2">
            Description
            <textarea
              className="min-h-20 rounded-lg border border-line bg-surface px-3 py-2 text-ink"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
            <label className="flex flex-col gap-1 text-sm text-ink-2">
              Price $ per person
              <input
                className={input}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                placeholder="not checked"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-ink-2">
              Note
              <input
                className={input}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                placeholder="e.g. Estimate; check the official site"
              />
            </label>
          </div>
          <p className="-mt-2 text-xs text-muted">
            Leave the price empty if not checked; 0 means free.
          </p>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm text-ink-2">Location</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {(
                [
                  ["pin", "On the map"],
                  ["none", "No fixed location"],
                  ["far", "Too far to draw"],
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
                  {pin
                    ? `Pin at ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}. Drag it to adjust.`
                    : "Tap the map to drop the pin."}
                </p>
              </>
            )}
          </fieldset>

          <label className="flex flex-col gap-1 text-sm text-ink-2">
            Only on one day (events such as a game)
            <select className={input} value={fixed} onChange={(e) => setFixed(e.target.value)}>
              <option value="">Any day</option>
              {data.days.map((d) => (
                <option key={d} value={d}>
                  {dayLabelLong(d)}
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
            <p className="text-sm text-ink-2">You can add a photo after saving.</p>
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
                className="h-11 rounded-lg px-3 text-bad hover:bg-grid"
              >
                Delete place
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={close}
                className="h-11 rounded-lg border border-line px-4 hover:bg-grid"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="h-11 rounded-lg bg-accent px-5 font-semibold text-on-accent disabled:opacity-60"
              >
                {busy ? "Saving…" : existing ? "Save" : "Add place"}
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
