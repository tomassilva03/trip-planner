"use client";
import { useMemo, useState } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { CATEGORIES, categoryIndex } from "@/lib/categories";
import { dayOf, passesFilter, type StatusFilter } from "@/lib/trip";
import { PlaceCard } from "./place-card";
import type { TripState } from "./use-trip-state";

const STATUS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All places" },
  { value: "off", label: "Not on the plan" },
  { value: "on", label: "On the plan" },
  { value: "yes", label: "Both said yes" },
  { value: "hide", label: "Hide the ones someone said no to" },
];

export function PlacesView({
  state,
  onEdit,
  onAdd,
}: {
  state: TripState;
  onEdit?: (placeId: string) => void;
  onAdd?: () => void;
}) {
  const { data, actions } = state;
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const travelers = data.trip.travelers;

  const dayById = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of data.places) {
      const d = dayOf(data.plan, p.id);
      if (d) m.set(p.id, d);
    }
    return m;
  }, [data.places, data.plan]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    data.places.forEach((p) => (c[p.category] = (c[p.category] ?? 0) + 1));
    return c;
  }, [data.places]);

  const list = useMemo(
    () =>
      data.places
        .filter((p) =>
          passesFilter(p, {
            q,
            category,
            status,
            onPlan: dayById.has(p.id),
            votes: data.votes[p.id],
            travelers,
          }),
        )
        .sort((a, b) => categoryIndex(a.category) - categoryIndex(b.category)),
    [data.places, data.votes, dayById, q, category, status, travelers],
  );

  const chip = (on: boolean) =>
    `inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm ${
      on
        ? "border-accent bg-accent-soft text-ink"
        : "border-line bg-surface text-ink-2 hover:bg-grid"
    }`;

  return (
    <section aria-label="Places">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search places"
          aria-label="Search places"
          className="h-11 min-w-36 flex-[1_1_180px] rounded-lg border border-line bg-surface px-3 text-ink"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusFilter)}
          aria-label="Filter by status"
          className="h-11 rounded-lg border border-line bg-surface px-2 text-ink"
        >
          {STATUS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="h-11 rounded-lg bg-accent px-4 font-semibold text-on-accent"
          >
            Add place
          </button>
        )}
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Categories">
        <button
          type="button"
          aria-pressed={category === "all"}
          onClick={() => setCategory("all")}
          className={chip(category === "all")}
        >
          All <span className="text-muted">{data.places.length}</span>
        </button>
        {CATEGORIES.filter((c) => counts[c.name]).map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={category === c.name}
            onClick={() => setCategory(c.name)}
            className={chip(category === c.name)}
          >
            <span style={{ color: `var(--c-${c.key})` }}>
              <CategoryIcon category={c.name} size={14} />
            </span>
            {c.name} <span className="text-muted">{counts[c.name]}</span>
          </button>
        ))}
      </div>

      <p className="mb-2.5 text-sm text-muted" aria-live="polite">
        {list.length} of {data.places.length} places
      </p>

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-axis p-5 text-center text-ink-2">
          No places match. Clear the search or the filters.
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
          {list.map((p) => (
            <PlaceCard
              key={p.id}
              place={p}
              days={data.days}
              plannedDay={dayById.get(p.id) ?? null}
              votes={data.votes[p.id]}
              travelers={travelers}
              city={data.trip.city}
              onAssign={actions.assign}
              onVote={actions.vote}
              onPrice={actions.setPrice}
              onEdit={onEdit}
            />
          ))}
        </div>
      )}
    </section>
  );
}
