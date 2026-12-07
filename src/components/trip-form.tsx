"use client";
import { useEffect, useRef, useState } from "react";
import { serverError } from "@/i18n/server-errors";
import type { TripFields, TripResult } from "@/app/trips/trip-actions";
import { LocationSearch } from "@/components/location-search";
import { RatesStatus, useTodaysRates } from "@/components/todays-rates";
import { useI18n } from "@/i18n/client";
import { tripDays } from "@/lib/trip";

const input = "field";
const label = "field-label";

export const DEFAULT_TRIP: TripFields = {
  name: "",
  city: "",
  playlist_url: "",
  start_date: "",
  end_date: "",
  travelers: ["Tomás", "Inês"],
  hotel_name: "",
  hotel_address: "",
  hotel_lat: null,
  hotel_lng: null,
  hotel_notes: "",
  hotel_check_in: "",
  hotel_check_out: "",
  flights: "",
  usd_to_eur: 0.9,
  gbp_to_eur: 1.19,
  buffer_pct: 10,
  food_usd_per_person_day: 70,
};

function Num({
  name,
  value,
  onChange,
  step = "any",
  min = 0,
  max,
}: {
  name: string;
  value: number;
  onChange: (v: number) => void;
  step?: string;
  min?: number;
  max: number;
}) {
  const [raw, setRaw] = useState(String(value));
  return (
    <label className={label}>
      {name}
      <input
        className={`${input} mt-auto`}
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        max={max}
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value);
          const v = Number(e.target.value.replace(",", "."));
          if (e.target.value.trim() !== "" && Number.isFinite(v)) onChange(v);
          else onChange(NaN);
        }}
      />
    </label>
  );
}

/** One block of settings: its title and purpose beside its fields (stacked on phones). */
export function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-6 gap-4 border-t border-line py-8 first:border-t-0 first:pt-2 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-10"
    >
      <div>
        <h2 id={`${id}-title`} className="font-display text-[1.5rem] leading-tight">
          {title}
        </h2>
        {description && <p className="mt-1.5 text-[0.9375rem] text-ink-2">{description}</p>}
      </div>
      <div className="panel flex min-w-0 flex-col gap-4 p-5 sm:p-6">{children}</div>
    </section>
  );
}

/** Trip details: name, dates, travellers, hotel, flight notes and money. */
export function TripForm({
  initial,
  submitLabel,
  onSubmit,
  extra,
  autoRates = false,
}: {
  initial: TripFields;
  submitLabel: string;
  onSubmit: (fields: TripFields) => Promise<TripResult | void>;
  extra?: React.ReactNode;
  /** New trips: fill in today's ECB rates as soon as the form opens. */
  autoRates?: boolean;
}) {
  const { locale, t } = useI18n();
  const ts = t.settings;
  const [f, setF] = useState<TripFields>(initial);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const dirty = JSON.stringify(f) !== baseline;
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  // Bumped when today's rates are filled in, so the rate fields show the new values.
  const [ratesKey, setRatesKey] = useState(0);
  const todaysRates = useTodaysRates(autoRates);
  const ratesFilled = useRef(false);
  useEffect(() => {
    if (todaysRates.kind !== "ok" || ratesFilled.current) return;
    ratesFilled.current = true;
    const { usd_to_eur, gbp_to_eur } = todaysRates.rates;
    setF((x) => ({ ...x, usd_to_eur, gbp_to_eur }));
    setRatesKey((k) => k + 1);
  }, [todaysRates]);
  const set = <K extends keyof TripFields>(k: K, v: TripFields[K]) => {
    setSaved(false);
    setF((x) => ({ ...x, [k]: v }));
  };

  const dayCount =
    f.start_date && f.end_date && f.end_date >= f.start_date
      ? tripDays(f.start_date, f.end_date).length
      : 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    for (const k of [
      "usd_to_eur",
      "gbp_to_eur",
      "buffer_pct",
      "food_usd_per_person_day",
    ] as const) {
      if (!Number.isFinite(f[k])) return setError(ts.fillNumbers);
    }
    if (!f.start_date || !f.end_date) return setError(ts.chooseDays);
    setBusy(true);
    try {
      const res = await onSubmit({
        ...f,
        travelers: f.travelers.map((t) => t.trim()).filter(Boolean),
      });
      if (res && !res.ok) setError(serverError(res.error, locale));
      else if (res && res.ok) {
        setSaved(true);
        setBaseline(JSON.stringify(f));
      }
    } catch (err) {
      // redirect() from a server action throws a special error that Next handles.
      if (err && typeof err === "object" && "digest" in err) throw err;
      setError(ts.couldNotSave);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col" noValidate>
      <Section id="trip" title={ts.tripTitle} description={ts.tripText}>
        <label className={label}>
          {ts.name}
          <input
            className={input}
            value={f.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder={ts.namePlaceholder}
            maxLength={120}
            required
          />
        </label>
        <label className={label}>
          {ts.city}
          <input
            className={input}
            value={f.city ?? ""}
            onChange={(e) => set("city", e.target.value)}
            maxLength={120}
          />
        </label>
        <label className={label}>
          {ts.playlist}
          <input
            className={input}
            type="url"
            inputMode="url"
            value={f.playlist_url ?? ""}
            onChange={(e) => set("playlist_url", e.target.value)}
            placeholder="https://open.spotify.com/playlist/…"
            maxLength={300}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            {ts.firstDay}
            <input
              className={input}
              type="date"
              value={f.start_date}
              onChange={(e) => set("start_date", e.target.value)}
              required
            />
          </label>
          <label className={label}>
            {ts.lastDay}
            <input
              className={input}
              type="date"
              value={f.end_date}
              min={f.start_date || undefined}
              onChange={(e) => set("end_date", e.target.value)}
              required
            />
          </label>
        </div>
        {dayCount > 0 && (
          <p className="text-sm text-ink-2" aria-live="polite">
            {ts.daysOnPlan(dayCount)}
          </p>
        )}
      </Section>

      <Section id="travellers" title={ts.travellersTitle} description={ts.travellersText}>
        <div className="flex flex-col gap-2" role="group" aria-label={ts.travellersTitle}>
          {f.travelers.map((t, i) => (
            <div key={i} className="flex gap-2">
              <input
                className={input}
                value={t}
                aria-label={ts.traveller(i + 1)}
                maxLength={60}
                onChange={(e) =>
                  set(
                    "travelers",
                    f.travelers.map((x, j) => (j === i ? e.target.value : x)),
                  )
                }
              />
              <button
                type="button"
                disabled={f.travelers.length <= 1}
                onClick={() =>
                  set(
                    "travelers",
                    f.travelers.filter((_, j) => j !== i),
                  )
                }
                aria-label={ts.removeTraveller(i + 1)}
                className="btn w-12 shrink-0 px-0"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        {f.travelers.length < 8 && (
          <button
            type="button"
            onClick={() => set("travelers", [...f.travelers, ""])}
            className="btn btn-sm self-start"
          >
            {ts.addTraveller}
          </button>
        )}
      </Section>

      <Section id="hotel" title={ts.hotelTitle} description={ts.hotelText}>
        <label className={label}>
          {ts.hotelName}
          <input
            className={input}
            value={f.hotel_name ?? ""}
            onChange={(e) => set("hotel_name", e.target.value)}
            maxLength={200}
          />
        </label>
        <LocationSearch
          label={ts.findHotel}
          near={
            f.hotel_lat !== null && f.hotel_lng !== null
              ? { lat: f.hotel_lat!, lng: f.hotel_lng! }
              : null
          }
          onPick={(r) => {
            setSaved(false);
            setF((x) => ({ ...x, hotel_address: r.label, hotel_lat: r.lat, hotel_lng: r.lng }));
          }}
        />
        <label className={label}>
          {ts.address}
          <input
            className={input}
            value={f.hotel_address ?? ""}
            onChange={(e) => set("hotel_address", e.target.value)}
            maxLength={300}
          />
        </label>
        <p className="-mt-2 text-xs text-muted" aria-live="polite">
          {f.hotel_lat !== null && f.hotel_lng !== null
            ? ts.onMapAt(Number(f.hotel_lat).toFixed(5), Number(f.hotel_lng).toFixed(5))
            : ts.notOnMap}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            {ts.checkIn}
            <input
              className={input}
              value={f.hotel_check_in ?? ""}
              onChange={(e) => set("hotel_check_in", e.target.value)}
              placeholder={ts.checkInPlaceholder}
              maxLength={60}
            />
          </label>
          <label className={label}>
            {ts.checkOut}
            <input
              className={input}
              value={f.hotel_check_out ?? ""}
              onChange={(e) => set("hotel_check_out", e.target.value)}
              placeholder={ts.checkOutPlaceholder}
              maxLength={60}
            />
          </label>
        </div>
        <label className={label}>
          {ts.hotelNotes}
          <textarea
            className="field min-h-20"
            value={f.hotel_notes ?? ""}
            onChange={(e) => set("hotel_notes", e.target.value)}
            maxLength={1000}
          />
        </label>
      </Section>

      <Section id="flights" title={ts.flightsTitle} description={ts.flightsText}>
        <label className={label}>
          {ts.flightNotes}
          <textarea
            className="field min-h-20"
            value={f.flights ?? ""}
            onChange={(e) => set("flights", e.target.value)}
            maxLength={2000}
            placeholder={ts.flightNotesPlaceholder}
          />
        </label>
      </Section>

      <Section id="money" title={ts.moneyTitle} description={ts.moneyText}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Num
            key={`usd-${ratesKey}`}
            name={ts.usdToEur}
            value={f.usd_to_eur}
            max={10}
            onChange={(v) => set("usd_to_eur", v)}
          />
          <Num
            key={`gbp-${ratesKey}`}
            name={ts.gbpToEur}
            value={f.gbp_to_eur}
            max={10}
            onChange={(v) => set("gbp_to_eur", v)}
          />
          <Num
            name={ts.bufferPct}
            value={f.buffer_pct}
            max={100}
            step="1"
            onChange={(v) => set("buffer_pct", v)}
          />
          <Num
            name={ts.mealsPerDay}
            value={f.food_usd_per_person_day}
            max={10000}
            step="5"
            onChange={(v) => set("food_usd_per_person_day", v)}
          />
        </div>
        <RatesStatus state={todaysRates} />
        <p className="text-xs text-muted">{ts.ratesNote}</p>
      </Section>

      {extra}

      {/* Stays in view while the form is on screen, so the save is never out of sight. */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-2 border-t border-line bg-page px-4 py-3 sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
          <p className="mr-auto text-sm" aria-live="polite">
            {error ? (
              <span role="alert" className="text-bad">
                {error}
              </span>
            ) : saved && !dirty ? (
              <span role="status" className="text-good">
                {ts.saved}
              </span>
            ) : dirty ? (
              <span className="text-ink-2">{ts.unsaved}</span>
            ) : (
              <span className="text-muted">{ts.noChanges}</span>
            )}
          </p>
          <button type="submit" disabled={busy} className="btn btn-primary px-6">
            {busy ? ts.saving : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
