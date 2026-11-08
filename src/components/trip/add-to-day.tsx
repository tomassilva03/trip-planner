"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { categoryName } from "@/i18n/categories";
import { useI18n } from "@/i18n/client";
import { categoryColor, categoryIndex } from "@/lib/categories";
import { priceText } from "@/lib/format";
import { canBeOnDay, dayLabel, dayLabelLong, dayOf, effectivePrice } from "@/lib/trip";
import { Icon } from "./icons";
import type { TripState } from "./use-trip-state";

/**
 * Plan a day from Days & map: pick places to add (or move here from another day) without
 * going back to Places. Stays open, so several can be added in a row.
 */
export function AddToDay({ state, day }: { state: TripState; day: string }) {
  const { locale, t: msg } = useI18n();
  const td = msg.days;
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="btn mt-4 w-full" onClick={() => setOpen(true)}>
        <Icon name="plus" />
        {td.addToDay}
      </button>
      {open && <AddDialog state={state} day={day} locale={locale} onClose={() => setOpen(false)} />}
    </>
  );
}

function AddDialog({
  state,
  day,
  locale,
  onClose,
}: {
  state: TripState;
  day: string;
  locale: "en" | "pt";
  onClose: () => void;
}) {
  const { t: msg } = useI18n();
  const td = msg.days;
  const { data, actions } = state;
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const travelers = data.trip.travelers;

  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal();
  }, []);
  const close = () => {
    ref.current?.close();
    onClose();
  };

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.places
      .map((p) => {
        const on = dayOf(data.plan, p.id);
        const both = travelers.length > 0 && travelers.every((n) => data.votes[p.id]?.[n] === 1);
        return { p, on, both };
      })
      .filter(({ on }) => all || !on || on === day)
      .filter(({ p }) => !term || `${p.name} ${p.description ?? ""}`.toLowerCase().includes(term))
      .sort(
        (a, b) =>
          Number(b.both) - Number(a.both) ||
          categoryIndex(a.p.category) - categoryIndex(b.p.category) ||
          a.p.name.localeCompare(b.p.name),
      );
  }, [data.places, data.plan, data.votes, travelers, q, all, day]);

  const dayText = dayLabelLong(day, locale);
  const chip = (on: boolean) =>
    `h-11 rounded-[10px] px-3.5 text-[0.9375rem] font-medium ${on ? "bg-ink text-page" : "text-ink-2 hover:text-ink"}`;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="add-day-title"
      className="m-auto flex max-h-[92dvh] w-[min(640px,calc(100%-24px))] flex-col overflow-hidden rounded-[20px] border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/55"
    >
      <div className="flex flex-col gap-3 border-b border-grid p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="add-day-title" className="font-display text-2xl">
            {td.addTitle(dayText)}
          </h2>
          <button type="button" onClick={close} className="btn btn-primary btn-sm">
            {td.done}
          </button>
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={td.searchPlaces}
          aria-label={td.searchPlaces}
          className="field"
          autoFocus
        />
        <div
          className="flex rounded-[14px] bg-raised p-1 self-start"
          role="group"
          aria-label={td.show}
        >
          <button
            type="button"
            aria-pressed={!all}
            onClick={() => setAll(false)}
            className={chip(!all)}
          >
            {td.notOnPlan}
          </button>
          <button
            type="button"
            aria-pressed={all}
            onClick={() => setAll(true)}
            className={chip(all)}
          >
            {td.allPlaces}
          </button>
        </div>
      </div>

      <ul className="flex-1 overflow-auto px-5 py-2" aria-label={td.addTitle(dayText)}>
        {rows.map(({ p, on, both }) => {
          const here = on === day;
          const allowed = canBeOnDay(p, day);
          const price = effectivePrice(p);
          return (
            <li
              key={p.id}
              className="flex items-center gap-3 border-b border-grid py-2.5 last:border-0"
              data-testid="add-row"
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  color: categoryColor(p.category),
                  background: `color-mix(in srgb, ${categoryColor(p.category)} 14%, var(--surface))`,
                }}
              >
                <CategoryIcon category={p.category} size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.name}</span>
                <span className="block truncate text-sm text-ink-2">
                  {categoryName(p.category, locale)} · {priceText(price, locale)}
                  {both ? ` · ${td.bothYes}` : ""}
                  {on && !here ? ` · ${td.onDay(dayLabel(on, locale))}` : ""}
                </span>
              </span>
              {!allowed ? (
                <span className="text-right text-sm text-ink-2">
                  {td.onlyOn(dayLabel(p.fixed_date!, locale))}
                </span>
              ) : here ? (
                <button
                  type="button"
                  onClick={() => actions.assign(p.id, day)}
                  aria-label={td.removeHereAria(p.name, dayText)}
                  className="btn btn-sm shrink-0 border-ink max-sm:w-11 max-sm:px-0"
                >
                  <Icon name="check" size={16} />
                  <span className="max-sm:sr-only">{td.onThisDay}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => actions.assign(p.id, day)}
                  aria-label={
                    on ? td.moveHereAria(p.name, dayText) : td.addPlaceAria(p.name, dayText)
                  }
                  className="btn btn-sm shrink-0"
                >
                  <Icon name="plus" size={16} />
                  {on ? td.moveHere : td.add}
                </button>
              )}
            </li>
          );
        })}
        {!rows.length && (
          <li className="py-6 text-center text-ink-2">{q ? td.noMatch : td.allPlanned}</li>
        )}
      </ul>
    </dialog>
  );
}
