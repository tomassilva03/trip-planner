"use client";
import { updateTripNumbers } from "@/app/trips/[id]/actions";
import type { BudgetLine } from "@/lib/budget";
import { RatesButton } from "@/components/rates-button";
import { eur, eurCents, money } from "@/lib/format";
import { dayLabel } from "@/lib/trip";
import { DownloadSheet } from "./download-sheet";
import { NumberField } from "./number-field";
import type { TripState } from "./use-trip-state";

type TripNumbers = "usd_to_eur" | "gbp_to_eur" | "food_usd_per_person_day" | "buffer_pct";

function Row({ line }: { line: BudgetLine }) {
  return (
    <tr className="border-b border-grid align-top">
      <td className="py-2 pr-2 leading-snug">
        {line.name}
        {line.day && <span className="text-xs text-ink-2"> ({dayLabel(line.day)})</span>}
        {line.kind !== "activity" && (
          <span
            className={`ml-1.5 inline-block rounded-full border px-1.5 text-xs leading-[1.125rem] font-medium whitespace-nowrap ${
              line.checked
                ? "border-good bg-[color-mix(in_srgb,var(--good)_10%,var(--surface))] text-good"
                : "border-dashed border-axis text-ink-2"
            }`}
          >
            {line.checked ? "✓ quoted" : "estimate"}
          </span>
        )}
      </td>
      <td className="py-2 pr-2 text-right font-mono text-[0.8125rem] whitespace-nowrap text-ink-2">
        {money(line.unit, line.currency)} × {Number(line.qty.toFixed(2))}
      </td>
      <td className="py-2 text-right font-medium whitespace-nowrap tabular-nums">
        {eur(line.eur)}
      </td>
    </tr>
  );
}

export function BudgetPanel({ state }: { state: TripState }) {
  const { data, budget: b, run } = state;
  const t = data.trip;
  const people = t.travelers.length;
  const who = people === 2 ? "both of you" : people === 1 ? "you" : `all ${people} of you`;

  const setNumber = (key: TripNumbers, v: number) =>
    run({ ...data, trip: { ...t, [key]: v } }, () => updateTripNumbers({ tripId: t.id, [key]: v }));

  return (
    // Desktop: the table on the left; rates and notes in a column beside it.
    <section
      aria-label="Budget"
      className="grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:items-start"
    >
      <div className="lg:col-start-1 lg:row-start-1">
        <h2 className="font-display text-[2rem] leading-tight">Budget for {who}</h2>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-2">
          Estimates in euros. Items marked “quoted” are real prices; the rest are estimates.
          Activities follow what is on the plan, at the price on each card, for {people}{" "}
          {people === 1 ? "person" : "people"}.
        </p>
      </div>

      <div className="my-5 flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 lg:sticky lg:top-[72px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:my-0">
        <h3 className="text-sm font-medium">Rates and daily costs</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
          <NumberField
            label="USD to EUR"
            value={t.usd_to_eur}
            min={0.01}
            max={10}
            onCommit={(v) => setNumber("usd_to_eur", v)}
          />
          <NumberField
            label="GBP to EUR"
            value={t.gbp_to_eur}
            min={0.01}
            max={10}
            onCommit={(v) => setNumber("gbp_to_eur", v)}
          />
          <NumberField
            label="Meals $ per person per day"
            value={t.food_usd_per_person_day}
            min={0}
            max={10000}
            step="5"
            className="w-full"
            onCommit={(v) => setNumber("food_usd_per_person_day", v)}
          />
          <NumberField
            label="Buffer %"
            value={t.buffer_pct}
            min={0}
            max={100}
            step="1"
            className="w-full"
            onCommit={(v) => setNumber("buffer_pct", v)}
          />
        </div>
        <RatesButton
          onRates={(r) => {
            // The request takes a moment: start from the latest state, not this render's.
            const cur = state.get();
            const rates = { usd_to_eur: r.usd_to_eur, gbp_to_eur: r.gbp_to_eur };
            run({ ...cur, trip: { ...cur.trip, ...rates } }, () =>
              updateTripNumbers({ tripId: cur.trip.id, ...rates }),
            );
          }}
        />
        {b.unpriced.length > 0 && (
          <p role="note" className="note-warn" data-testid="unpriced">
            <b>No price yet for:</b> {b.unpriced.map((u) => u.name).join(", ")}. They are not in the
            total. Type a price on the card to include them.
          </p>
        )}
        <p className="text-xs leading-relaxed text-ink-2">
          USD and GBP are converted at the rates above, which are assumptions. Check them before
          booking.
        </p>
        <DownloadSheet state={state} />
      </div>

      <div className="lg:col-start-1 lg:row-start-2 lg:mt-5">
        <table className="w-full border-collapse text-[0.9375rem]" data-testid="budget-table">
          <thead>
            <tr className="border-b border-axis text-left text-xs text-ink-2">
              <th className="pb-1.5 font-medium">Item</th>
              <th className="pb-1.5 text-right font-medium">Price × qty</th>
              <th className="pb-1.5 text-right font-medium">EUR</th>
            </tr>
          </thead>
          <tbody>
            {b.fixed.map((l, i) => (
              <Row key={l.id ?? i} line={l} />
            ))}
            <tr>
              <th
                colSpan={3}
                className="font-display border-b border-axis pt-5 pb-1 text-left text-[1.0625rem]"
              >
                Activities on the plan
              </th>
            </tr>
            {b.activities.length ? (
              b.activities.map((l) => <Row key={l.id} line={l} />)
            ) : (
              <tr>
                <td colSpan={3} className="py-2 text-xs text-ink-2">
                  No priced activities on the plan yet.
                </td>
              </tr>
            )}
            <tr className="border-b border-grid">
              <th className="pt-4 pb-2 text-left font-medium">Subtotal</th>
              <td />
              <td className="font-display pt-4 pb-2 text-right text-base">{eur(b.subtotal)}</td>
            </tr>
            <tr className="border-b border-grid">
              <td className="py-2 text-ink-2">Buffer ({Number(t.buffer_pct)}%)</td>
              <td />
              <td className="font-display py-2 text-right text-[0.9375rem]">{eur(b.buffer)}</td>
            </tr>
            <tr className="border-t-2 border-ink">
              <td className="font-display pt-2.5 text-[1.25rem]">Total</td>
              <td className="pt-2.5 pr-3 text-right align-middle text-xs whitespace-nowrap text-ink-2 tabular-nums">
                {eurCents(b.total)}
              </td>
              <td
                className="font-display pt-2.5 text-right text-[1.625rem] leading-tight"
                data-testid="budget-total"
              >
                {eur(b.total)}
              </td>
            </tr>
            <tr>
              <td className="font-display pb-1 text-[1.125rem]">Each</td>
              <td className="pr-3 pb-1 text-right text-xs whitespace-nowrap text-ink-2 tabular-nums">
                {eurCents(b.perPerson)}
              </td>
              <td
                className="font-display pb-1 text-right text-[1.25rem] leading-tight"
                data-testid="budget-each"
              >
                {eur(b.perPerson)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
