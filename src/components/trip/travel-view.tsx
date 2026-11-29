"use client";
import Link from "next/link";
import { useState } from "react";
import { checklistProgress, STAGES, type Stage } from "@/lib/travel";
import { BoardingPass } from "./boarding-pass";
import { FlightForm } from "./flight-form";
import { Icon } from "./icons";
import { useI18n } from "@/i18n/client";
import type { TripState } from "./use-trip-state";

export const hotelMapsUrl = (name: string | null, address: string | null) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [name, address].filter(Boolean).join(", "),
  )}`;

/** Travel: the flights, the hotel and the checklists for before and after the flights. */
export function TravelView({ state }: { state: TripState }) {
  const { data } = state;
  const { t: msg } = useI18n();
  const tt = msg.trip;
  const t = data.trip;
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-12">
      <section aria-labelledby="flights-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 id="flights-title" className="font-display text-[2rem] leading-tight">
            {tt.flights}
          </h2>
          {data.canEdit && (
            <button type="button" className="btn" onClick={() => setEditing("new")}>
              <Icon name="plus" />
              {tt.addFlight}
            </button>
          )}
        </div>
        {data.flights.length ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {data.flights.map((f) => (
              <BoardingPass
                key={f.id}
                f={f}
                action={
                  data.canEdit && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setEditing(f.id)}
                      aria-label={tt.editFlight(f.from_code, f.to_code)}
                    >
                      {tt.edit}
                    </button>
                  )
                }
              />
            ))}
          </div>
        ) : (
          <p className="rounded-[20px] border border-dashed border-axis p-8 text-center text-ink-2">
            {tt.noFlights}
          </p>
        )}
        {t.flights && (
          <div className="mt-4 rounded-[20px] border border-line bg-surface p-5">
            <h3 className="text-sm font-medium">{tt.flightNotes}</h3>
            <p className="mt-1 whitespace-pre-line text-ink-2">{t.flights}</p>
          </div>
        )}
      </section>

      <section aria-labelledby="hotel-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 id="hotel-title" className="font-display text-[2rem] leading-tight">
            {tt.hotel}
          </h2>
          {data.canEdit && (
            <Link href={`/trips/${t.id}/settings`} className="link text-sm">
              {tt.editHotel}
            </Link>
          )}
        </div>
        <HotelCard state={state} />
      </section>

      <section aria-labelledby="checklists-title">
        <div className="mb-4">
          <h2 id="checklists-title" className="font-display text-[2rem] leading-tight">
            {tt.checklists}
          </h2>
          <p className="mt-1 text-ink-2">{tt.checklistsText}</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {STAGES.map((s) => (
            <Checklist key={s.id} state={state} stage={s.id} label={tt.stage[s.id]} />
          ))}
        </div>
      </section>

      {editing && data.canEdit && (
        <FlightForm
          key={editing}
          state={state}
          flightId={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

export function HotelCard({ state, compact = false }: { state: TripState; compact?: boolean }) {
  const t = state.data.trip;
  const { t: msg } = useI18n();
  const tt = msg.trip;
  if (!t.hotel_name && !t.hotel_address)
    return (
      <p className="rounded-[20px] border border-dashed border-axis p-6 text-ink-2">{tt.noHotel}</p>
    );
  return (
    <article className="flex h-full flex-col gap-4 rounded-[20px] border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink text-page">
          <Icon name="bed" size={20} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-[1.375rem] leading-tight">{t.hotel_name ?? tt.hotel}</h3>
          {t.hotel_address && <p className="mt-0.5 text-ink-2">{t.hotel_address}</p>}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-raised px-4 py-3">
          <dt className="text-xs text-muted">{tt.checkIn}</dt>
          <dd className="font-display text-[1.25rem] leading-tight">
            {t.hotel_check_in ?? tt.notSet}
          </dd>
        </div>
        <div className="rounded-xl bg-raised px-4 py-3">
          <dt className="text-xs text-muted">{tt.checkOut}</dt>
          <dd className="font-display text-[1.25rem] leading-tight">
            {t.hotel_check_out ?? tt.notSet}
          </dd>
        </div>
      </dl>
      {!compact && t.hotel_notes && <p className="text-ink-2">{t.hotel_notes}</p>}
      <a
        href={hotelMapsUrl(t.hotel_name, t.hotel_address)}
        target="_blank"
        rel="noopener noreferrer"
        className="link mt-auto inline-flex items-center gap-1.5 self-start text-sm"
      >
        <Icon name="pin" size={16} />
        {tt.openHotel}
      </a>
    </article>
  );
}

function Checklist({ state, stage, label }: { state: TripState; stage: Stage; label: string }) {
  const { data, actions } = state;
  const edit = data.canEdit;
  const { t: msg } = useI18n();
  const tt = msg.trip;
  const items = data.checklist
    .filter((i) => i.stage === stage)
    .sort((a, b) => a.position - b.position);
  const p = checklistProgress(items).find((x) => x.id === stage)!;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const id = `check-${stage}`;

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    if (await actions.addCheck(stage, text)) setText("");
    setBusy(false);
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col rounded-[20px] border border-line bg-surface p-5"
      data-testid="checklist"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`${id}-title`} className="font-display text-[1.375rem] leading-tight">
          {label}
        </h3>
        <p className="text-sm text-ink-2">{tt.ofDone(p.done, p.total)}</p>
      </div>
      <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-grid">
        <div
          className="h-full rounded-full bg-good transition-[width] duration-300"
          style={{ width: p.total ? `${(p.done / p.total) * 100}%` : "0%" }}
        />
      </div>

      <ul className="mt-3 flex flex-col">
        {items.map((i) => (
          <li key={i.id} className="flex items-start gap-1 border-b border-grid last:border-0">
            <label
              className={`flex min-h-11 flex-1 items-start gap-3 py-2.5 ${edit ? "cursor-pointer" : ""}`}
            >
              <input
                type="checkbox"
                checked={i.done}
                onChange={() => actions.toggleCheck(i.id)}
                disabled={!edit}
                className="mt-0.5 h-5 w-5 shrink-0"
              />
              <span className={i.done ? "text-muted line-through" : ""}>{i.text}</span>
            </label>
            {edit && (
              <button
                type="button"
                onClick={() => actions.removeCheck(i.id)}
                aria-label={tt.removeItem(i.text)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-muted hover:bg-grid hover:text-ink"
              >
                <Icon name="close" size={16} />
              </button>
            )}
          </li>
        ))}
        {!items.length && <li className="py-2 text-ink-2">{tt.nothingHere}</li>}
      </ul>

      {edit && (
        <form onSubmit={add} className="mt-3 flex gap-2">
          <label htmlFor={`${id}-new`} className="sr-only">
            {tt.addTo(label)}
          </label>
          <input
            id={`${id}-new`}
            className="field min-w-0 flex-1"
            value={text}
            maxLength={300}
            placeholder={tt.addAnItem}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn" disabled={busy || !text.trim()}>
            {tt.add}
          </button>
        </form>
      )}
    </section>
  );
}
