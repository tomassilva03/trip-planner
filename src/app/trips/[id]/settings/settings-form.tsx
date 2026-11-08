"use client";
import { useState } from "react";
import {
  deleteBudgetItem,
  deleteTrip,
  saveBudgetItem,
  updateTrip,
  type BudgetItemFields,
} from "@/app/trips/trip-actions";
import { Section, TripForm } from "@/components/trip-form";
import { CoverPicker, type CoverOption } from "./cover-picker";
import type { BudgetItemRow, TripRow } from "@/lib/trip";

const input = "field h-11 px-2.5";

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

  // Visible labels on phones; on wider screens the column headings above the list name them.
  const lbl = "field-label text-[0.8125rem]";
  const hide = "sm:sr-only";
  return (
    <li
      className="grid gap-x-3 gap-y-2.5 border-b border-grid py-4 last:border-0 sm:grid-cols-[minmax(0,1fr)_88px_112px_84px] sm:items-center"
      data-testid="budget-item"
    >
      <label className={lbl}>
        <span className={hide}>Item</span>
        <input
          className={input}
          value={f.name}
          maxLength={200}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
      </label>
      {meals ? (
        <p className="text-sm text-ink-2 sm:col-span-3">
          From “Meals $ per person per day” × travellers × days.
        </p>
      ) : (
        <div className="grid grid-cols-[88px_1fr_1fr] gap-2 sm:contents">
          <label className={lbl}>
            <span className={hide}>Currency</span>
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
          <label className={lbl}>
            <span className={hide}>Price each</span>
            <input
              className={`${input} text-right tabular-nums`}
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              value={String(f.unit)}
              onChange={(e) => setF({ ...f, unit: e.target.value as unknown as number })}
            />
          </label>
          <label className={lbl}>
            <span className={hide}>Quantity</span>
            <input
              className={`${input} text-right tabular-nums`}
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
      <div className="flex flex-col gap-2 sm:col-span-4 lg:flex-row lg:items-center lg:gap-4">
        <label className="flex flex-1 items-center gap-3 text-[0.8125rem] font-medium">
          <span className="w-10 shrink-0">Note</span>
          <input
            className={`${input} flex-1`}
            value={f.note ?? ""}
            maxLength={1000}
            placeholder="Optional"
            onChange={(e) => setF({ ...f, note: e.target.value })}
          />
        </label>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={f.checked}
              onChange={(e) => setF({ ...f, checked: e.target.checked })}
              className="h-5 w-5"
            />
            Real quoted price (not an estimate)
          </label>
          {state === "saved" && !dirty && (
            <span role="status" className="text-sm text-good">
              Saved.
            </span>
          )}
          {error && (
            <span role="alert" className="text-sm text-bad">
              {error}
            </span>
          )}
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
                  className="btn btn-sm"
                >
                  {state === "saving" ? "Saving…" : "Save item"}
                </button>
              </>
            )}
          </span>
        </div>
      </div>
    </li>
  );
}

export function SettingsForm({
  trip,
  items,
  covers,
}: {
  trip: TripRow;
  items: BudgetItemRow[];
  covers: CoverOption[];
}) {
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
    <div className="flex flex-col">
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

      <Section
        id="cover"
        title="Cover photo"
        description="The photo at the top of the trip and on the trip list. Saved as soon as you choose."
      >
        <CoverPicker tripId={trip.id} current={trip.cover_place_id} places={covers} />
      </Section>

      <Section
        id="budget-items"
        title="Budget items"
        description="Fixed costs: flights, hotel, passes and the like. Activities come from the plan. Each item saves on its own."
      >
        <div
          aria-hidden="true"
          className="hidden grid-cols-[minmax(0,1fr)_88px_112px_84px] gap-x-3 border-b border-axis pb-2 text-xs font-medium text-ink-2 sm:grid"
        >
          <span>Item</span>
          <span>Currency</span>
          <span className="text-right">Price each</span>
          <span className="text-right">Quantity</span>
        </div>
        <ul className="-mt-4">
          {list.map((b) => (
            <ItemRow
              key={b.id}
              item={b}
              onSaved={(row) => setList(list.map((x) => (x.id === row.id ? row : x)))}
              onDeleted={(id) => setList(list.filter((x) => x.id !== id))}
            />
          ))}
        </ul>
        <button type="button" onClick={add} disabled={adding} className="btn self-start">
          {adding ? "Adding…" : "Add budget item"}
        </button>
      </Section>

      <Section
        id="delete"
        title="Delete this trip"
        description="Removes the trip with its places, plan, votes, photos, flights, checklists and budget."
      >
        {confirmTrip ? (
          <div className="flex flex-col gap-3" role="alertdialog" aria-labelledby="delete-confirm">
            <p id="delete-confirm">
              Delete {trip.name} and everything in it? This cannot be undone.
            </p>
            <div className="flex flex-wrap gap-2">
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
            className="btn self-start border-[color-mix(in_srgb,var(--bad)_50%,transparent)] text-bad"
          >
            Delete trip…
          </button>
        )}
      </Section>
    </div>
  );
}
