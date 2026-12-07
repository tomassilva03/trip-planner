"use client";
import { useState } from "react";
import { serverError } from "@/i18n/server-errors";
import {
  deleteBudgetItem,
  deleteTrip,
  saveBudgetItem,
  updateTrip,
  type BudgetItemFields,
} from "@/app/trips/trip-actions";
import { Section, TripForm } from "@/components/trip-form";
import { CoverPicker, type CoverOption } from "./cover-picker";
import { useI18n } from "@/i18n/client";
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
  const { locale, t } = useI18n();
  const ts = t.settings;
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
      return setError(res && !res.ok ? serverError(res.error, locale) : ts.couldNotSaveShort);
    }
    setState("saved");
    onSaved(f);
  };

  const remove = async () => {
    const res = await deleteBudgetItem(item.id).catch(() => null);
    if (!res || !res.ok) {
      setState("idle");
      return setError(res && !res.ok ? serverError(res.error, locale) : ts.couldNotDelete);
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
        <span className={hide}>{ts.item}</span>
        <input
          className={input}
          value={f.name}
          maxLength={200}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
      </label>
      {meals ? (
        <p className="text-sm text-ink-2 sm:col-span-3">{ts.mealsFrom}</p>
      ) : (
        <div className="grid grid-cols-[88px_1fr_1fr] gap-2 sm:contents">
          <label className={lbl}>
            <span className={hide}>{ts.currency}</span>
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
            <span className={hide}>{ts.priceEach}</span>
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
            <span className={hide}>{ts.quantity}</span>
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
          <span className="w-10 shrink-0">{ts.note}</span>
          <input
            className={`${input} flex-1`}
            value={f.note ?? ""}
            maxLength={1000}
            placeholder={ts.optional}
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
            {ts.quoted}
          </label>
          {state === "saved" && !dirty && (
            <span role="status" className="text-sm text-good">
              {ts.saved}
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
                <span className="self-center text-sm">{ts.removeItemQ}</span>
                <button type="button" onClick={() => setState("idle")} className="btn btn-sm">
                  {ts.keep}
                </button>
                <button type="button" onClick={remove} className="btn btn-sm btn-danger">
                  {ts.remove}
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
                    {ts.remove}
                  </button>
                )}
                <button
                  type="button"
                  onClick={save}
                  disabled={!dirty || state === "saving"}
                  className="btn btn-sm"
                >
                  {state === "saving" ? ts.saving : ts.saveItem}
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
  const { t } = useI18n();
  const ts = t.settings;
  const [list, setList] = useState(items);
  const [confirmTrip, setConfirmTrip] = useState(false);
  const [adding, setAdding] = useState(false);

  const add = async () => {
    setAdding(true);
    const row = {
      id: null,
      trip_id: trip.id,
      name: ts.newItem,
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
          playlist_url: trip.playlist_url ?? "",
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
        submitLabel={ts.saveSettings}
        onSubmit={(fields) => updateTrip(trip.id, fields)}
      />

      <Section id="cover" title={ts.coverTitle} description={ts.coverText}>
        <CoverPicker tripId={trip.id} current={trip.cover_place_id} places={covers} />
      </Section>

      <Section id="budget-items" title={ts.itemsTitle} description={ts.itemsText}>
        <div
          aria-hidden="true"
          className="hidden grid-cols-[minmax(0,1fr)_88px_112px_84px] gap-x-3 border-b border-axis pb-2 text-xs font-medium text-ink-2 sm:grid"
        >
          <span>{ts.item}</span>
          <span>{ts.currency}</span>
          <span className="text-right">{ts.priceEach}</span>
          <span className="text-right">{ts.quantity}</span>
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
          {adding ? ts.adding : ts.addItem}
        </button>
      </Section>

      <Section id="delete" title={ts.deleteTitle} description={ts.deleteText}>
        {confirmTrip ? (
          <div className="flex flex-col gap-3" role="alertdialog" aria-labelledby="delete-confirm">
            <p id="delete-confirm">{ts.deleteConfirm(trip.name)}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setConfirmTrip(false)} className="btn">
                {ts.keepTrip}
              </button>
              <button type="button" onClick={() => deleteTrip(trip.id)} className="btn btn-danger">
                {ts.deleteTrip}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmTrip(true)}
            className="btn self-start border-[color-mix(in_srgb,var(--bad)_50%,transparent)] text-bad"
          >
            {ts.deleteTripDots}
          </button>
        )}
      </Section>
    </div>
  );
}
