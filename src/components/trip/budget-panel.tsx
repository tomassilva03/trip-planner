"use client";
import { updateTripNumbers } from "@/app/trips/[id]/actions";
import type { BudgetLine } from "@/lib/budget";
import { RatesButton } from "@/components/rates-button";
import { eur, eurCents, money } from "@/lib/format";
import { dayLabel } from "@/lib/trip";
import { DownloadSheet } from "./download-sheet";
import { NumberField } from "./number-field";
import { useI18n } from "@/i18n/client";
import type { TripState } from "./use-trip-state";

type TripNumbers = "usd_to_eur" | "gbp_to_eur" | "food_usd_per_person_day" | "buffer_pct";

function Row({ line }: { line: BudgetLine }) {
  const { locale, t: msg } = useI18n();
  const td = msg.days;
  return (
    <tr className="border-b border-grid align-top">
      <td className="py-2 pr-2 leading-snug">
        {line.name}
        {line.day && <span className="text-xs text-ink-2"> ({dayLabel(line.day, locale)})</span>}
        {line.kind !== "activity" && (
          <span
            className={`ml-1.5 inline-block rounded-full border px-1.5 text-xs leading-[1.125rem] font-medium whitespace-nowrap ${
              line.checked
                ? "border-good bg-[color-mix(in_srgb,var(--good)_10%,var(--surface))] text-good"
                : "border-dashed border-axis text-ink-2"
            }`}
          >
            {line.checked ? td.quoted : td.estimate}
          </span>
        )}
      </td>
      <td className="py-2 pr-2 text-right font-mono text-[0.8125rem] whitespace-nowrap text-ink-2">
        {money(line.unit, line.currency, locale)} ×{" "}
        {Number(line.qty.toFixed(2)).toLocaleString(locale === "pt" ? "pt-PT" : "en-GB")}
      </td>
      <td className="py-2 text-right font-medium whitespace-nowrap tabular-nums">
        {eur(line.eur, locale)}
      </td>
    </tr>
  );
}

export function BudgetPanel({ state }: { state: TripState }) {
  const { data, budget: b, run } = state;
  const t = data.trip;
  const people = t.travelers.length;
  const { locale, t: msg } = useI18n();
  const td = msg.days;
  const ts = msg.settings;

  const setNumber = (key: TripNumbers, v: number) =>
    run({ ...data, trip: { ...t, [key]: v } }, () => updateTripNumbers({ tripId: t.id, [key]: v }));

  return (
    // Desktop: the table on the left; rates and notes in a column beside it.
    <section
      aria-label={td.budget}
      className="grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] lg:items-start"
    >
      <div className="lg:col-start-1 lg:row-start-1">
        <h2 className="font-display text-[2rem] leading-tight">{td.budgetFor(people)}</h2>
        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-2">
          {td.budgetIntro(people)}
        </p>
      </div>

      <div className="my-5 flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 lg:sticky lg:top-[72px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:my-0">
        <h3 className="text-sm font-medium">{td.ratesTitle}</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
          <NumberField
            label={ts.usdToEur}
            value={t.usd_to_eur}
            min={0.01}
            max={10}
            readOnly={!data.canEdit}
            onCommit={(v) => setNumber("usd_to_eur", v)}
          />
          <NumberField
            label={ts.gbpToEur}
            value={t.gbp_to_eur}
            min={0.01}
            max={10}
            readOnly={!data.canEdit}
            onCommit={(v) => setNumber("gbp_to_eur", v)}
          />
          <NumberField
            label={ts.mealsPerDay}
            value={t.food_usd_per_person_day}
            min={0}
            max={10000}
            step="5"
            className="w-full"
            readOnly={!data.canEdit}
            onCommit={(v) => setNumber("food_usd_per_person_day", v)}
          />
          <NumberField
            label={ts.bufferPct}
            value={t.buffer_pct}
            min={0}
            max={100}
            step="1"
            className="w-full"
            readOnly={!data.canEdit}
            onCommit={(v) => setNumber("buffer_pct", v)}
          />
        </div>
        {data.canEdit && (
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
        )}
        {b.unpriced.length > 0 && (
          <p role="note" className="note-warn" data-testid="unpriced">
            <b>{td.noPriceFor}</b> {b.unpriced.map((u) => u.name).join(", ")}
            {td.noPriceText}
          </p>
        )}
        <p className="text-xs leading-relaxed text-ink-2">{td.ratesFootnote}</p>
        <DownloadSheet state={state} />
      </div>

      <div className="lg:col-start-1 lg:row-start-2 lg:mt-5">
        <table className="w-full border-collapse text-[0.9375rem]" data-testid="budget-table">
          <thead>
            <tr className="border-b border-axis text-left text-xs text-ink-2">
              <th className="pb-1.5 font-medium">{td.item}</th>
              <th className="pb-1.5 text-right font-medium">{td.priceQty}</th>
              <th className="pb-1.5 text-right font-medium">{td.eur}</th>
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
                {td.activities}
              </th>
            </tr>
            {b.activities.length ? (
              b.activities.map((l) => <Row key={l.id} line={l} />)
            ) : (
              <tr>
                <td colSpan={3} className="py-2 text-xs text-ink-2">
                  {td.noActivities}
                </td>
              </tr>
            )}
            <tr className="border-b border-grid">
              <th className="pt-4 pb-2 text-left font-medium">{td.subtotal}</th>
              <td />
              <td className="font-display pt-4 pb-2 text-right text-base">
                {eur(b.subtotal, locale)}
              </td>
            </tr>
            <tr className="border-b border-grid">
              <td className="py-2 text-ink-2">{td.buffer(Number(t.buffer_pct))}</td>
              <td />
              <td className="font-display py-2 text-right text-[0.9375rem]">
                {eur(b.buffer, locale)}
              </td>
            </tr>
            <tr className="border-t-2 border-ink">
              <td className="font-display pt-2.5 text-[1.25rem]">{td.total}</td>
              <td className="pt-2.5 pr-3 text-right align-middle text-xs whitespace-nowrap text-ink-2 tabular-nums">
                {eurCents(b.total, locale)}
              </td>
              <td
                className="font-display pt-2.5 text-right text-[1.625rem] leading-tight"
                data-testid="budget-total"
              >
                {eur(b.total, locale)}
              </td>
            </tr>
            <tr>
              <td className="font-display pb-1 text-[1.125rem]">{td.each}</td>
              <td className="pr-3 pb-1 text-right text-xs whitespace-nowrap text-ink-2 tabular-nums">
                {eurCents(b.perPerson, locale)}
              </td>
              <td
                className="font-display pb-1 text-right text-[1.25rem] leading-tight"
                data-testid="budget-each"
              >
                {eur(b.perPerson, locale)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
