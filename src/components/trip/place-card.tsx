"use client";
import { memo, useState } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { categoryColor } from "@/lib/categories";
import { priceText } from "@/lib/format";
import {
  canBeOnDay,
  dayLabel,
  dayLabelLong,
  effectivePrice,
  mapsUrl,
  photosUrl,
  VOTE_TEXT,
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
};

function PriceInput({
  place,
  onPrice,
}: {
  place: Place;
  onPrice: (id: string, price: number | null) => void;
}) {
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
      Your price $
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
        aria-label={`Price per person in dollars for ${place.name}`}
        className="field h-9 w-[4.5rem] px-2 text-right text-sm num"
      />
    </label>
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
}: Props) {
  const price = effectivePrice(place);
  const allYes = travelers.length > 0 && travelers.every((t) => votes?.[t] === 1);
  const noLocation = place.lat === null || place.lng === null;
  const notes = [
    noLocation && "no fixed location",
    place.off_map && "not on the map",
    place.fixed_date && `only on ${dayLabelLong(place.fixed_date)}`,
  ].filter(Boolean) as string[];
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-2xl border bg-surface shadow-card ${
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
            <CategoryIcon category={place.category} size={52} />
          )}
          {plannedDay && (
            <span className="font-display absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-accent py-0.5 pr-2.5 pl-1.5 text-sm font-semibold text-on-accent shadow">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full border-2 border-current"
              />
              {dayLabel(plannedDay)}
            </span>
          )}
          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full bg-surface/95 px-2.5 py-0.5 text-xs font-medium text-ink shadow">
            <span className="text-[var(--c)]">
              <CategoryIcon category={place.category} size={13} />
            </span>
            {place.category}
          </span>
        </div>
        {place.photo_url && place.photo_credit && (
          <figcaption className="truncate border-b border-grid px-3.5 py-1 text-[0.6875rem] text-muted">
            {place.photo_source_url ? (
              <a
                href={place.photo_source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-ink hover:underline"
              >
                Photo: {place.photo_credit}
                {place.photo_license ? `, ${place.photo_license}` : ""}
              </a>
            ) : (
              <>Photo: {place.photo_credit}</>
            )}
          </figcaption>
        )}
      </figure>

      <div className="flex flex-1 flex-col gap-3 p-3.5 pt-3">
        <div>
          <h3 className="font-display text-[1.3125rem] leading-tight font-semibold">
            {place.name}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm">
            <span className={price === null ? "text-ink-2 italic" : "font-semibold text-ink"}>
              {priceText(price)}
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
        {place.description && (
          <p className="text-sm leading-relaxed text-ink-2">{place.description}</p>
        )}
        {place.cost_note && (
          <p className="border-l-2 border-axis pl-2 text-xs text-muted">{place.cost_note}</p>
        )}

        <div
          className="flex flex-wrap gap-1"
          role="group"
          aria-label={`Plan day for ${place.name}`}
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
                aria-label={`${on ? "Remove from" : "Add to"} ${dayLabel(d)}`}
                onClick={() => onAssign(place.id, d)}
                className={`font-display min-h-9 min-w-[3.25rem] rounded-lg border px-2 text-sm disabled:cursor-not-allowed disabled:border-dashed disabled:opacity-40 ${
                  on
                    ? "border-transparent bg-accent font-semibold text-on-accent"
                    : "border-line bg-surface text-ink-2 hover:border-accent hover:text-ink"
                }`}
              >
                {dayLabel(d)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {travelers.map((t) => {
            const v = votes?.[t] ?? 0;
            return (
              <button
                key={t}
                type="button"
                onClick={() => onVote(place.id, t)}
                aria-label={`${t} vote for ${place.name}: ${v ? VOTE_TEXT[v] : "none"}`}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${VOTE_STYLE[v]}`}
              >
                {t} <b className="font-semibold">{VOTE_TEXT[v]}</b>
                {VOTE_MARK[v] && (
                  <span aria-hidden="true" className="text-xs">
                    {VOTE_MARK[v]}
                  </span>
                )}
              </button>
            );
          })}
          {allYes && <span className="text-sm font-semibold text-good">✓ Both yes</span>}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-grid pt-3 text-sm">
          <a
            className="link"
            href={photosUrl(place.name, city)}
            target="_blank"
            rel="noopener noreferrer"
          >
            See photos
          </a>
          <a className="link" href={mapsUrl(place, city)} target="_blank" rel="noopener noreferrer">
            Google Maps
          </a>
          {onEdit && (
            <button type="button" className="link" onClick={() => onEdit(place.id)}>
              Edit
            </button>
          )}
          <span className="ml-auto">
            <PriceInput key={`${place.id}:${price}`} place={place} onPrice={onPrice} />
          </span>
        </div>
      </div>
    </article>
  );
}

export const PlaceCard = memo(PlaceCardInner);
