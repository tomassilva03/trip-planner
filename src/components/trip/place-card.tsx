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
  "border-line bg-surface text-ink-2",
  "border-good bg-[color-mix(in_srgb,var(--good)_18%,var(--surface))] text-ink",
  "border-warn bg-[color-mix(in_srgb,var(--warn)_18%,var(--surface))] text-ink",
  "border-bad bg-[color-mix(in_srgb,var(--bad)_16%,var(--surface))] text-ink",
];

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
    <label className="inline-flex items-center gap-1 text-sm text-ink-2">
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
        className="h-9 w-20 rounded-md border border-line bg-surface px-2 text-sm text-ink"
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
  return (
    <article
      className={`flex flex-col overflow-hidden rounded-xl border bg-surface ${
        plannedDay ? "border-accent shadow-[inset_0_0_0_1px_var(--accent)]" : "border-line"
      }`}
      style={{ ["--c" as string]: categoryColor(place.category) }}
      data-testid="place-card"
      aria-label={place.name}
    >
      <div
        className="relative flex h-32 items-center justify-center text-[color-mix(in_srgb,var(--c)_85%,var(--text))]"
        style={{
          background:
            "linear-gradient(135deg,color-mix(in srgb,var(--c) 24%,var(--surface)),color-mix(in srgb,var(--c) 8%,var(--surface)))",
        }}
      >
        {place.photo_url ? (
          // Signed Supabase Storage URL: plain img, sized and lazy.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={place.photo_url}
            alt=""
            width={800}
            height={533}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <CategoryIcon category={place.category} size={44} />
        )}
        {plannedDay && (
          <span className="absolute top-2 left-2 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-on-accent">
            {dayLabel(plannedDay)}
          </span>
        )}
        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-xs text-ink-2">
          <CategoryIcon category={place.category} size={12} />
          {place.category}
        </span>
        {place.photo_url && place.photo_credit && (
          <span className="absolute right-0 bottom-0 max-w-full truncate rounded-tl bg-black/55 px-1.5 py-0.5 text-[10px] text-white">
            {place.photo_source_url ? (
              <a href={place.photo_source_url} target="_blank" rel="noopener noreferrer">
                Photo: {place.photo_credit}
                {place.photo_license ? `, ${place.photo_license}` : ""}
              </a>
            ) : (
              <>Photo: {place.photo_credit}</>
            )}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <h3 className="text-[15px] leading-snug font-semibold">{place.name}</h3>
        <p className="text-sm text-ink-2">
          {priceText(price)}
          {noLocation && " · no fixed location"}
          {place.off_map && " · not on the map"}
          {place.fixed_date && ` · only on ${dayLabelLong(place.fixed_date)}`}
        </p>
        {place.description && <p className="text-sm text-ink-2">{place.description}</p>}
        {place.cost_note && <p className="text-xs text-muted">{place.cost_note}</p>}

        <div
          className="flex flex-wrap gap-1.5"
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
                className={`min-h-9 rounded-md border px-2 text-xs disabled:cursor-not-allowed disabled:opacity-35 ${
                  on
                    ? "border-transparent bg-accent text-on-accent"
                    : "border-line bg-surface text-ink-2 hover:bg-grid"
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
              </button>
            );
          })}
          {allYes && <span className="text-sm font-semibold text-good">✓ Both yes</span>}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-1 text-sm">
          <a
            className="text-accent underline-offset-2 hover:underline"
            href={photosUrl(place.name, city)}
            target="_blank"
            rel="noopener noreferrer"
          >
            See photos
          </a>
          <a
            className="text-accent underline-offset-2 hover:underline"
            href={mapsUrl(place, city)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Google Maps
          </a>
          {onEdit && (
            <button
              type="button"
              className="text-accent underline-offset-2 hover:underline"
              onClick={() => onEdit(place.id)}
            >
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
