"use client";
import { updateTripNumbers } from "@/app/trips/[id]/actions";
import type { BudgetLine } from "@/lib/budget";
import { eur, eurCents, money } from "@/lib/format";
import { dayLabel } from "@/lib/trip";
import { NumberField } from "./number-field";
import type { TripState } from "./use-trip-state";

type TripNumbers = "usd_to_eur" | "gbp_to_eur" | "food_usd_per_person_day" | "buffer_pct";

function Row({ line }: { line: BudgetLine }) {
  return (
    <tr className="border-b border-grid align-top">
      <td className="py-1.5 pr-2">
        {line.name}
        {line.day && <span className="text-xs text-muted"> ({dayLabel(line.day)})</span>}
        {line.kind !== "activity" && (
          <span
            className={`ml-1.5 inline-block rounded-full border px-1.5 text-[11px] ${
              line.checked ? "border-good text-good" : "border-line text-muted"
            }`}
          >
            {line.checked ? "✓ quoted" : "estimate"}
          </span>
        )}
      </td>
      <td className="py-1.5 pr-2 text-right whitespace-nowrap tabular-nums">
        {money(line.unit, line.currency)} × {Number(line.qty.toFixed(2))}
      </td>
      <td className="py-1.5 text-right whitespace-nowrap tabular-nums">{eur(line.eur)}</td>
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
    <section aria-label="Budget">
      <h2 className="text-base font-semibold">Budget for {who}</h2>
      <p className="mt-1 text-xs text-ink-2">
        Estimates in euros. Items marked “quoted” are real prices; the rest are estimates.
        Activities follow what is on the plan, at the price on each card, for {people}{" "}
        {people === 1 ? "person" : "people"}.
      </p>

      <div className="my-3 flex flex-wrap gap-3">
        <NumberField
          label="USD to EUR"
          value={t.usd_to_eur}
          min={0.01}
          max={10}
          step="0.01"
          onCommit={(v) => setNumber("usd_to_eur", v)}
        />
        <NumberField
          label="GBP to EUR"
          value={t.gbp_to_eur}
          min={0.01}
          max={10}
          step="0.01"
          onCommit={(v) => setNumber("gbp_to_eur", v)}
        />
        <NumberField
          label="Meals $ per person per day"
          value={t.food_usd_per_person_day}
          min={0}
          max={10000}
          step="5"
          className="w-28"
          onCommit={(v) => setNumber("food_usd_per_person_day", v)}
        />
        <NumberField
          label="Buffer %"
          value={t.buffer_pct}
          min={0}
          max={100}
          step="1"
          className="w-20"
          onCommit={(v) => setNumber("buffer_pct", v)}
        />
      </div>

      <table className="w-full border-collapse text-sm" data-testid="budget-table">
        <thead>
          <tr className="border-b border-grid text-left text-ink-2">
            <th className="py-1.5 font-semibold">Item</th>
            <th className="py-1.5 text-right font-semibold">Price × qty</th>
            <th className="py-1.5 text-right font-semibold">EUR</th>
          </tr>
        </thead>
        <tbody>
          {b.fixed.map((l, i) => (
            <Row key={l.id ?? i} line={l} />
          ))}
          <tr>
            <th colSpan={3} className="pt-3 pb-1 text-left font-semibold">
              Activities on the plan
            </th>
          </tr>
          {b.activities.length ? (
            b.activities.map((l) => <Row key={l.id} line={l} />)
          ) : (
            <tr>
              <td colSpan={3} className="py-1.5 text-xs text-muted">
                No priced activities on the plan yet.
              </td>
            </tr>
          )}
          <tr className="border-b border-grid">
            <th className="py-1.5 text-left">Subtotal</th>
            <td />
            <td className="py-1.5 text-right font-semibold tabular-nums">{eur(b.subtotal)}</td>
          </tr>
          <tr className="border-b border-grid">
            <td className="py-1.5">Buffer ({Number(t.buffer_pct)}%)</td>
            <td />
            <td className="py-1.5 text-right tabular-nums">{eur(b.buffer)}</td>
          </tr>
          <tr className="font-bold">
            <td className="py-1.5">Total</td>
            <td className="py-1.5 text-right text-xs font-normal text-muted tabular-nums">
              {eurCents(b.total)}
            </td>
            <td className="py-1.5 text-right tabular-nums" data-testid="budget-total">
              {eur(b.total)}
            </td>
          </tr>
          <tr className="font-bold">
            <td className="py-1.5">Each</td>
            <td className="py-1.5 text-right text-xs font-normal text-muted tabular-nums">
              {eurCents(b.perPerson)}
            </td>
            <td className="py-1.5 text-right tabular-nums" data-testid="budget-each">
              {eur(b.perPerson)}
            </td>
          </tr>
        </tbody>
      </table>

      {b.unpriced.length > 0 && (
        <p
          role="note"
          className="mt-3 rounded-lg border border-warn bg-warn-bg px-3 py-2 text-sm text-ink"
          data-testid="unpriced"
        >
          <b>No price yet for:</b> {b.unpriced.map((u) => u.name).join(", ")}. They are not in the
          total. Type a price on the card to include them.
        </p>
      )}
      <p className="mt-3 text-xs text-muted">
        USD and GBP are converted at the rates above, which are assumptions. Check them before
        booking.
      </p>
    </section>
  );
}
