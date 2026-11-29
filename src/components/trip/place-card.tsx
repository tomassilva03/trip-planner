"use client";
import { memo, useState } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { categoryColor } from "@/lib/categories";
import { priceText } from "@/lib/format";
import { useI18n } from "@/i18n/client";
import { categoryName } from "@/i18n/categories";
import {
  canBeOnDay,
  dayLabel,
  dayLabelLong,
  effectivePrice,
  mapsUrl,
  photosUrl,
  type Place,
} from "@/lib/trip";

const VOTE_STYLE = [
  "border-line bg-surface text-ink-2 hover:border-axis",
  "border-good bg-[color-mix(in_srgb,var(--good)_14%,var(--surface))] text-ink",
  "border-warn bg-[color-mix(in_srgb,var(--warn)_14%,var(--surface))] text-ink",
  "border-bad bg-[color-mix(in_srgb,var(--bad)_12%,var(--surface))] text-ink",
];
/** A shape per vote, so the answer never rests on colour alone. */
const VOTE_MARK = ["", "✓", "?", "✕"];

type Props = {
  place: Place;
  days: string[];
  plannedDay: string | null;
  votes: Record<string, number> | undefined;
  travelers: string[];
  city: string | null;
  onAssign: (placeId: string, day: string) => void;
  onVote: (placeId: string, person: string) => void;
  onPrice: (placeId: string, price: number | null) => void;
  onEdit?: (placeId: string) => void;
  /** View-only login: show the day, votes and price without controls. */
  readOnly?: boolean;
  /** List layout: one compact row, with a day menu in place of the day buttons. */
  list?: boolean;
};

function PriceInput({
  place,
  onPrice,
}: {
  place: Place;
  onPrice: (id: string, price: number | null) => void;
}) {
  const { t: msg } = useI18n();
  const price = effectivePrice(place);
  const shown = price === null ? "" : String(price);
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const raw = draft.trim();
    setDraft(null);
    if (raw === shown) return;
    if (raw === "") return onPrice(place.id, null);
    const v = Number(raw.replace(",", "."));
    if (Number.isFinite(v) && v >= 0 && v <= 100_000) onPrice(place.id, Math.round(v * 100) / 100);
  };
  return (
    <label className="inline-flex items-center gap-1.5 text-sm text-ink-2">
      {msg.places.yourPrice}
      <input
        type="number"
        min={0}
        max={100000}
        step="any"
        inputMode="decimal"
        value={draft ?? shown}
        placeholder="?"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setDraft(null);
        }}
        aria-label={msg.places.priceFor(place.name)}
        className="field num h-11 w-[4.75rem] px-2.5 text-right"
      />
    </label>
  );
}

/** One traveller's vote: a button that cycles it, or a plain label for a viewer. */
function VoteChip({
  person,
  value,
  label,
  onVote,
  className,
}: {
  person: string;
  value: number;
  label: string;
  onVote?: () => void;
  className: string;
}) {
  const { t: msg } = useI18n();
  const body = (
    <>
      {person} <b className="font-medium">{msg.places.vote[value]}</b>
      {VOTE_MARK[value] && (
        <span aria-hidden="true" className="text-xs">
          {VOTE_MARK[value]}
        </span>
      )}
    </>
  );
  const cls = `inline-flex min-h-11 items-center gap-1.5 rounded-full border ${className} ${VOTE_STYLE[value]}`;
  return onVote ? (
    <button type="button" onClick={onVote} aria-label={label} className={cls}>
      {body}
    </button>
  ) : (
    <span aria-label={label} role="img" className={`${cls} hover:border-[inherit]`}>
      {body}
    </span>
  );
}

function PlaceCardInner({
  place,
  days,
  plannedDay,
  votes,
  travelers,
  city,
  onAssign,
  onVote,
  onPrice,
  onEdit,
  readOnly = false,
  list = false,
}: Props) {
  const price = effectivePrice(place);
  const { locale, t: msg } = useI18n();
  const tp = msg.places;
  const allYes = travelers.length > 0 && travelers.every((t) => votes?.[t] === 1);
  const noLocation = place.lat === null || place.lng === null;
  const notes = [
    noLocation && tp.noLocation,
    place.off_map && tp.notOnMap,
    place.fixed_date && tp.onlyOn(dayLabelLong(place.fixed_date, locale)),
  ].filter(Boolean) as string[];

  if (list) {
    return (
      <article
        className={`grid grid-cols-[88px_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-2xl border bg-surface p-3 sm:grid-cols-[120px_minmax(0,1fr)] lg:grid-cols-[120px_minmax(0,1fr)_auto] lg:items-center lg:gap-x-5 ${
          plannedDay ? "border-accent ring-1 ring-accent" : "border-line"
        }`}
        style={{ ["--c" as string]: categoryColor(place.category) }}
        data-testid="place-row"
        aria-label={place.name}
      >
        <div
          className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl text-[color-mix(in_srgb,var(--c)_80%,var(--text))] sm:aspect-[4/3]"
          style={{
            background:
              "radial-gradient(circle at 30% 20%,color-mix(in srgb,var(--c) 26%,var(--surface)),color-mix(in srgb,var(--c) 10%,var(--surface)) 70%)",
          }}
        >
          {place.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={place.photo_url}
              alt=""
              width={240}
              height={180}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <CategoryIcon category={categoryName(place.category, locale)} size={32} />
          )}
        </div>

        <div className="min-w-0">
          <h3 className="font-display truncate text-[1.1875rem] leading-tight">{place.name}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="inline-flex items-center gap-1 text-ink-2">
              <span className="text-[var(--c)]">
                <CategoryIcon category={categoryName(place.category, locale)} size={14} />
              </span>
              {categoryName(place.category, locale)}
            </span>
            <span className={price === null ? "text-ink-2 italic" : "font-medium text-ink"}>
              {priceText(price, locale)}
            </span>
            {notes.map((n) => (
              <span
                key={n}
                className="rounded-md border border-line bg-raised px-1.5 text-xs leading-5 text-ink-2"
              >
                {n}
              </span>
            ))}
          </p>
          {place.description && (
            <p className="mt-1 line-clamp-1 text-[0.9375rem] text-ink-2 lg:line-clamp-2">
              {place.description}
            </p>
          )}
          {place.photo_url && place.photo_credit && (
            <p className="mt-1 truncate text-xs text-muted">
              {tp.photo} {place.photo_credit}
              {place.photo_license ? `, ${place.photo_license}` : ""}
            </p>
          )}
        </div>

        <div className="col-span-2 flex flex-wrap items-center gap-2 lg:col-span-1 lg:max-w-[460px] lg:justify-end">
          {readOnly ? (
            <span
              className={`inline-flex h-11 items-center rounded-[10px] border px-3 text-[0.9375rem] ${
                plannedDay ? "border-ink font-medium" : "border-line text-ink-2"
              }`}
            >
              {plannedDay ? dayLabelLong(plannedDay, locale) : tp.notOnPlan}
            </span>
          ) : (
            <>
              <label className="sr-only" htmlFor={`day-${place.id}`}>
                {tp.dayFor(place.name)}
              </label>
              <select
                id={`day-${place.id}`}
                value={plannedDay ?? ""}
                onChange={(e) => {
                  const d = e.target.value;
                  if (d) onAssign(place.id, d);
                  else if (plannedDay) onAssign(place.id, plannedDay);
                }}
                className={`field h-11 w-auto pr-8 ${plannedDay ? "border-ink font-medium" : ""}`}
              >
                <option value="">{tp.notOnPlan}</option>
                {days.map((d) => (
                  <option key={d} value={d} disabled={!canBeOnDay(place, d)}>
                    {dayLabelLong(d, locale)}
                  </option>
                ))}
              </select>
            </>
          )}
          {travelers.map((t) => {
            const v = votes?.[t] ?? 0;
            return (
              <VoteChip
                key={t}
                person={t}
                value={v}
                label={tp.voteFor(t, place.name, v ? tp.vote[v] : tp.none)}
                onVote={readOnly ? undefined : () => onVote(place.id, t)}
                className="px-3 text-[0.9375rem]"
              />
            );
          })}
          {!readOnly && <PriceInput key={`${place.id}:${price}`} place={place} onPrice={onPrice} />}
          <span className="flex items-center gap-3 text-sm">
            <a
              className="link"
              href={mapsUrl(place, city)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {tp.map}
            </a>
            {onEdit && (
              <button type="button" className="link" onClick={() => onEdit(place.id)}>
                {tp.edit}
              </button>
            )}
          </span>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-2xl border bg-surface ${
        plannedDay ? "border-accent ring-1 ring-accent" : "border-line"
      }`}
      style={{ ["--c" as string]: categoryColor(place.category) }}
      data-testid="place-card"
      aria-label={place.name}
    >
      <figure className="m-0">
        <div
          className="relative flex aspect-[16/9] items-center justify-center text-[color-mix(in_srgb,var(--c)_80%,var(--text))]"
          style={{
            background:
              "radial-gradient(circle at 30% 20%,color-mix(in srgb,var(--c) 26%,var(--surface)),color-mix(in srgb,var(--c) 10%,var(--surface)) 70%)",
          }}
        >
          {place.photo_url ? (
            // Signed Supabase Storage URL: plain img, sized and lazy.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={place.photo_url}
              alt=""
              width={800}
              height={450}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <CategoryIcon category={categoryName(place.category, locale)} size={52} />
          )}
          {plannedDay && (
            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-surface py-1 pr-3 pl-2 text-[0.8125rem] font-medium text-ink shadow">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-accent" />
              {dayLabel(plannedDay, locale)}
            </span>
          )}
          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink shadow">
            <span className="text-[var(--c)]">
              <CategoryIcon category={categoryName(place.category, locale)} size={13} />
            </span>
            {categoryName(place.category, locale)}
          </span>
        </div>
        {place.photo_url && place.photo_credit && (
          <figcaption className="truncate border-b border-grid px-3.5 py-1 text-xs text-muted">
            {place.photo_source_url ? (
              <a
                href={place.photo_source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-ink hover:underline"
              >
                {tp.photo} {place.photo_credit}
                {place.photo_license ? `, ${place.photo_license}` : ""}
              </a>
            ) : (
              <>
                {tp.photo} {place.photo_credit}
              </>
            )}
          </figcaption>
        )}
      </figure>

      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <div>
          <h3 className="font-display text-[1.25rem] leading-tight">{place.name}</h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.9375rem]">
            <span className={price === null ? "text-ink-2 italic" : "font-medium text-ink"}>
              {priceText(price, locale)}
            </span>
            {notes.map((n) => (
              <span
                key={n}
                className="rounded-md border border-line bg-raised px-1.5 text-xs leading-5 text-ink-2"
              >
                {n}
              </span>
            ))}
          </p>
        </div>
        {place.description && <p className="leading-relaxed text-ink-2">{place.description}</p>}
        {place.cost_note && (
          <p className="border-l-2 border-axis pl-2 text-xs text-muted">{place.cost_note}</p>
        )}

        {readOnly ? (
          <p className="text-[0.9375rem]">
            {plannedDay ? (
              <span className="num inline-flex min-h-11 items-center rounded-[10px] border border-ink bg-ink px-3 font-medium text-page">
                {dayLabelLong(plannedDay, locale)}
              </span>
            ) : (
              <span className="text-ink-2">{tp.notOnPlan}</span>
            )}
          </p>
        ) : (
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label={tp.planDayFor(place.name)}
          >
            {days.map((d) => {
              const on = plannedDay === d;
              const allowed = canBeOnDay(place, d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  disabled={!allowed}
                  aria-label={
                    on ? tp.removeFrom(dayLabel(d, locale)) : tp.addTo(dayLabel(d, locale))
                  }
                  onClick={() => onAssign(place.id, d)}
                  className={`num min-h-11 min-w-[3.5rem] rounded-[10px] border px-2 text-[0.9375rem] transition-colors disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-40 ${
                    on
                      ? "border-ink bg-ink font-medium text-page"
                      : "border-line bg-surface text-ink-2 hover:border-[var(--border-strong)] hover:text-ink"
                  }`}
                >
                  {dayLabel(d, locale)}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {travelers.map((t) => {
            const v = votes?.[t] ?? 0;
            return (
              <VoteChip
                key={t}
                person={t}
                value={v}
                label={tp.voteFor(t, place.name, v ? tp.vote[v] : tp.none)}
                onVote={readOnly ? undefined : () => onVote(place.id, t)}
                className="px-3.5 text-[0.9375rem]"
              />
            );
          })}
          {allYes && <span className="text-sm font-medium text-good">{tp.bothYes}</span>}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-grid pt-3 text-sm">
          <a
            className="link"
            href={photosUrl(place.name, city)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {tp.seePhotos}
          </a>
          <a className="link" href={mapsUrl(place, city)} target="_blank" rel="noopener noreferrer">
            {tp.googleMaps}
          </a>
          {onEdit && (
            <button type="button" className="link" onClick={() => onEdit(place.id)}>
              {tp.edit}
            </button>
          )}
          {!readOnly && (
            <span className="ml-auto">
              <PriceInput key={`${place.id}:${price}`} place={place} onPrice={onPrice} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export const PlaceCard = memo(PlaceCardInner);
