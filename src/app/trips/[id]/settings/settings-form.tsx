"use client";
import { useState } from "react";
import {
  deleteBudgetItem,
  deleteTrip,
  saveBudgetItem,
  updateTrip,
  type BudgetItemFields,
} from "@/app/trips/trip-actions";
import { TripForm } from "@/components/trip-form";
import type { BudgetItemRow, TripRow } from "@/lib/trip";

const input = "field h-10 px-2.5";

function ItemRow({
  item,
  onSaved,
  onDeleted,
}: {
  item: BudgetItemRow;
  onSaved: (row: BudgetItemRow) => void;
  onDeleted: (id: string) => void;
}) {
  const [f, setF] = useState(item);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "confirm">("idle");
  const [error, setError] = useState<string | null>(null);
  const meals = item.kind === "meals";
  const dirty = JSON.stringify(f) !== JSON.stringify(item);

  const save = async () => {
    setError(null);
    setState("saving");
    const fields: BudgetItemFields = {
      id: f.id,
      trip_id: f.trip_id,
      name: f.name,
      currency: f.currency as BudgetItemFields["currency"],
      unit: Number(f.unit),
      qty: Number(f.qty),
      checked: f.checked,
      note: f.note ?? "",
      position: f.position,
    };
    const res = await saveBudgetItem(fields).catch(() => null);
    if (!res || !res.ok) {
      setState("idle");
      return setError(res && !res.ok ? res.error : "Could not save.");
    }
    setState("saved");
    onSaved(f);
  };

  const remove = async () => {
    const res = await deleteBudgetItem(item.id).catch(() => null);
    if (!res || !res.ok) {
      setState("idle");
      return setError(res && !res.ok ? res.error : "Could not delete.");
    }
    onDeleted(item.id);
  };

  return (
    <li
      className="flex flex-col gap-2.5 border-b border-grid py-4 last:border-0"
      data-testid="budget-item"
    >
      <label className="field-label text-[0.8125rem]">
        Item
        <input
          className={input}
          value={f.name}
          maxLength={200}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
      </label>
      {meals ? (
        <p className="text-xs text-muted">
          Price and quantity come from “Meals $ per person per day” × travellers × days.
        </p>
      ) : (
        <div className="grid grid-cols-[90px_1fr_1fr] gap-2">
          <label className="field-label text-[0.8125rem]">
            Currency
            <select
              className={input}
              value={f.currency}
              onChange={(e) => setF({ ...f, currency: e.target.value })}
            >
              <option>EUR</option>
              <option>USD</option>
              <option>GBP</option>
            </select>
          </label>
          <label className="field-label text-[0.8125rem]">
            Price each
            <input
              className={input}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={String(f.unit)}
              onChange={(e) => setF({ ...f, unit: e.target.value as unknown as number })}
            />
          </label>
          <label className="field-label text-[0.8125rem]">
            Quantity
            <input
              className={input}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={String(f.qty)}
              onChange={(e) => setF({ ...f, qty: e.target.value as unknown as number })}
            />
          </label>
        </div>
      )}
      <label className="field-label text-[0.8125rem]">
        Note
        <input
          className={input}
          value={f.note ?? ""}
          maxLength={1000}
          onChange={(e) => setF({ ...f, note: e.target.value })}
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex min-h-10 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={f.checked}
            onChange={(e) => setF({ ...f, checked: e.target.checked })}
            className="h-5 w-5"
          />
          Real quoted price (not an estimate)
        </label>
        <span className="ml-auto flex gap-2">
          {state === "confirm" ? (
            <>
              <span className="self-center text-sm">Remove this item?</span>
              <button type="button" onClick={() => setState("idle")} className="btn btn-sm">
                Keep
              </button>
              <button type="button" onClick={remove} className="btn btn-sm btn-danger">
                Remove
              </button>
            </>
          ) : (
            <>
              {!meals && (
                <button
                  type="button"
                  onClick={() => setState("confirm")}
                  className="btn btn-sm btn-ghost text-bad"
                >
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={save}
                disabled={!dirty || state === "saving"}
                className="btn btn-sm font-semibold"
              >
                {state === "saving" ? "Saving…" : "Save item"}
              </button>
            </>
          )}
        </span>
      </div>
      {state === "saved" && !dirty && (
        <p role="status" className="text-xs text-good">
          Saved.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
    </li>
  );
}

export function SettingsForm({ trip, items }: { trip: TripRow; items: BudgetItemRow[] }) {
  const [list, setList] = useState(items);
  const [confirmTrip, setConfirmTrip] = useState(false);
  const [adding, setAdding] = useState(false);

  const add = async () => {
    setAdding(true);
    const row = {
      id: null,
      trip_id: trip.id,
      name: "New item",
      currency: "EUR" as const,
      unit: 0,
      qty: 1,
      checked: false,
      note: "",
      position: Math.max(-1, ...list.map((b) => b.position)) + 1,
    };
    const res = await saveBudgetItem(row).catch(() => null);
    setAdding(false);
    if (res?.ok) setList([...list, { ...row, id: res.id, note: null, kind: "fixed" }]);
  };

  return (
    <div className="flex flex-col gap-10">
      <TripForm
        initial={{
          name: trip.name,
          city: trip.city ?? "",
          start_date: trip.start_date,
          end_date: trip.end_date,
          travelers: trip.travelers,
          hotel_name: trip.hotel_name ?? "",
          hotel_address: trip.hotel_address ?? "",
          hotel_lat: trip.hotel_lat,
          hotel_lng: trip.hotel_lng,
          hotel_notes: trip.hotel_notes ?? "",
          hotel_check_in: trip.hotel_check_in ?? "",
          hotel_check_out: trip.hotel_check_out ?? "",
          flights: trip.flights ?? "",
          usd_to_eur: trip.usd_to_eur,
          gbp_to_eur: trip.gbp_to_eur,
          buffer_pct: trip.buffer_pct,
          food_usd_per_person_day: trip.food_usd_per_person_day,
        }}
        submitLabel="Save settings"
        onSubmit={(fields) => updateTrip(trip.id, fields)}
      />

      <section aria-labelledby="budget-items-title" className="panel p-5">
        <h2 id="budget-items-title" className="font-display text-xl font-semibold">
          Budget items
        </h2>
        <p className="mt-1 text-xs text-muted">
          Fixed costs for the trip. Activities come from the plan and are not listed here.
        </p>
        <ul>
          {list.map((b) => (
            <ItemRow
              key={b.id}
              item={b}
              onSaved={(row) => setList(list.map((x) => (x.id === row.id ? row : x)))}
              onDeleted={(id) => setList(list.filter((x) => x.id !== id))}
            />
          ))}
        </ul>
        <button type="button" onClick={add} disabled={adding} className="btn mt-3">
          {adding ? "Adding…" : "Add budget item"}
        </button>
      </section>

      <section
        className="rounded-2xl border border-[color-mix(in_srgb,var(--bad)_45%,transparent)] p-5"
        aria-labelledby="danger-title"
      >
        <h2 id="danger-title" className="font-display text-xl font-semibold">
          Delete this trip
        </h2>
        {confirmTrip ? (
          <div className="mt-2 flex flex-col gap-3">
            <p className="text-sm">
              Delete {trip.name} with all its places, plan, votes, photos and budget? This cannot be
              undone.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setConfirmTrip(false)} className="btn">
                Keep the trip
              </button>
              <button type="button" onClick={() => deleteTrip(trip.id)} className="btn btn-danger">
                Delete trip
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmTrip(true)}
            className="btn btn-ghost mt-2 text-bad"
          >
            Delete trip…
          </button>
        )}
      </section>
    </div>
  );
}
