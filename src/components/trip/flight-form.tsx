"use client";
import { useEffect, useRef, useState } from "react";
import { deleteFlight, saveFlight, type FlightFields } from "@/app/trips/[id]/travel-actions";
import { hhmm, LEGS, sortFlights, type FlightRow, type Leg } from "@/lib/travel";
import type { TripState } from "./use-trip-state";

type Draft = Omit<FlightFields, "tripId" | "id" | "arrive_day_offset"> & {
  arrive_day_offset: string;
};

const empty = (date: string, leg: Leg): Draft => ({
  leg,
  flight_date: date,
  airline: "",
  flight_number: "",
  from_code: "",
  from_name: "",
  depart_time: "",
  to_code: "",
  to_name: "",
  arrive_time: "",
  arrive_day_offset: "0",
  stops: "",
  booking_ref: "",
  note: "",
});

const fromRow = (f: FlightRow): Draft => ({
  leg: f.leg as Leg,
  flight_date: f.flight_date,
  airline: f.airline ?? "",
  flight_number: f.flight_number ?? "",
  from_code: f.from_code,
  from_name: f.from_name ?? "",
  depart_time: hhmm(f.depart_time),
  to_code: f.to_code,
  to_name: f.to_name ?? "",
  arrive_time: hhmm(f.arrive_time),
  arrive_day_offset: String(f.arrive_day_offset),
  stops: f.stops ?? "",
  booking_ref: f.booking_ref ?? "",
  note: f.note ?? "",
});

/** Add or edit a flight, in a dialog. */
export function FlightForm({
  state,
  flightId,
  onClose,
}: {
  state: TripState;
  /** null = add a new flight */
  flightId: string | null;
  onClose: () => void;
}) {
  const { data, setData, say } = state;
  const existing = flightId ? (data.flights.find((f) => f.id === flightId) ?? null) : null;
  const ref = useRef<HTMLDialogElement>(null);
  const [d, setD] = useState<Draft>(() =>
    existing
      ? fromRow(existing)
      : empty(
          data.trip.start_date,
          data.flights.some((f) => f.leg === "outbound") ? "return" : "outbound",
        ),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);

  const close = () => {
    ref.current?.close();
    onClose();
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const fields: FlightFields = {
      ...d,
      tripId: data.trip.id,
      id: existing?.id ?? null,
      arrive_day_offset: Number(d.arrive_day_offset),
    };
    setBusy(true);
    const res = await saveFlight(fields).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) return setError(res?.error ?? "Could not save. Check the connection.");
    const cur = state.get();
    const row: FlightRow = {
      id: res.id,
      trip_id: cur.trip.id,
      created_at: existing?.created_at ?? new Date().toISOString(),
      leg: d.leg,
      flight_date: d.flight_date,
      airline: d.airline?.trim() || null,
      flight_number: d.flight_number?.trim() || null,
      from_code: d.from_code.trim().toUpperCase(),
      from_name: d.from_name?.trim() || null,
      depart_time: d.depart_time,
      to_code: d.to_code.trim().toUpperCase(),
      to_name: d.to_name?.trim() || null,
      arrive_time: d.arrive_time,
      arrive_day_offset: Number(d.arrive_day_offset),
      stops: d.stops?.trim() || null,
      booking_ref: d.booking_ref?.trim() || null,
      note: d.note?.trim() || null,
    };
    const flights = sortFlights([...cur.flights.filter((f) => f.id !== res.id), row]);
    setData({ ...cur, flights });
    say(existing ? "Flight saved." : "Flight added.", "info");
    close();
  };

  const remove = async () => {
    if (!existing) return;
    setBusy(true);
    const res = await deleteFlight({ tripId: data.trip.id, id: existing.id }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) return setError(res && !res.ok ? res.error : "Could not delete.");
    const cur = state.get();
    setData({ ...cur, flights: cur.flights.filter((f) => f.id !== existing.id) });
    say("Flight deleted.", "info");
    close();
  };

  const text = (
    k: keyof Draft,
    label: string,
    extra: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label className="field-label">
      {label}
      <input
        className="field"
        value={(d[k] as string | null) ?? ""}
        onChange={(e) => set(k, e.target.value as Draft[typeof k])}
        {...extra}
      />
    </label>
  );

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="flight-form-title"
      className="m-auto max-h-[92dvh] w-[min(600px,calc(100%-24px))] overflow-auto rounded-[20px] border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/55"
    >
      {confirmDelete && existing ? (
        <div className="flex flex-col gap-4 p-6" role="alertdialog" aria-labelledby="flight-del">
          <h2 id="flight-del" className="font-display text-2xl">
            Delete the flight {existing.from_code} to {existing.to_code}?
          </h2>
          <p className="text-ink-2">This cannot be undone.</p>
          {error && <p className="text-sm text-bad">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" autoFocus onClick={() => setConfirmDelete(false)} className="btn">
              Keep it
            </button>
            <button type="button" onClick={remove} disabled={busy} className="btn btn-danger">
              {busy ? "Deleting…" : "Delete flight"}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={save} className="flex flex-col gap-4 p-6" noValidate>
          <div className="flex items-center justify-between gap-3">
            <h2 id="flight-form-title" className="font-display text-2xl">
              {existing ? "Edit flight" : "Add a flight"}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="btn btn-ghost w-11 px-0 text-lg"
            >
              ✕
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field-label">
              Which flight
              <select
                className="field"
                value={d.leg}
                onChange={(e) => set("leg", e.target.value as Leg)}
              >
                {LEGS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            {text("flight_date", "Date", { type: "date", required: true })}
            {text("airline", "Airline", { maxLength: 60, placeholder: "e.g. TAP Air Portugal" })}
            {text("flight_number", "Flight number", { maxLength: 12, placeholder: "e.g. TP 203" })}
          </div>

          <fieldset className="grid gap-3 sm:grid-cols-[110px_minmax(0,1fr)_120px]">
            <legend className="mb-2 text-sm font-medium">From</legend>
            {text("from_code", "Airport code", {
              maxLength: 3,
              autoCapitalize: "characters",
              placeholder: "OPO",
              required: true,
            })}
            {text("from_name", "City or airport", { maxLength: 80, placeholder: "Porto" })}
            {text("depart_time", "Departs", { type: "time", required: true })}
          </fieldset>

          <fieldset className="grid gap-3 sm:grid-cols-[110px_minmax(0,1fr)_120px]">
            <legend className="mb-2 text-sm font-medium">To</legend>
            {text("to_code", "Airport code", {
              maxLength: 3,
              autoCapitalize: "characters",
              placeholder: "EWR",
              required: true,
            })}
            {text("to_name", "City or airport", { maxLength: 80, placeholder: "Newark" })}
            {text("arrive_time", "Arrives", { type: "time", required: true })}
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field-label">
              Arrives on
              <select
                className="field"
                value={d.arrive_day_offset}
                onChange={(e) => set("arrive_day_offset", e.target.value)}
              >
                <option value="0">The same day</option>
                <option value="1">The next day</option>
                <option value="2">Two days later</option>
              </select>
            </label>
            {text("stops", "Stops", { maxLength: 120, placeholder: "Empty if direct" })}
            {text("booking_ref", "Booking reference", { maxLength: 20 })}
            {text("note", "Note", { maxLength: 500, placeholder: "e.g. Seats 23A and 23B" })}
          </div>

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
                Delete flight
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={close} className="btn">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="btn btn-primary">
                {busy ? "Saving…" : existing ? "Save flight" : "Add flight"}
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}
