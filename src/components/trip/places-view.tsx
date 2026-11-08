"use client";
import { useEffect, useMemo, useState } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { CATEGORIES, categoryIndex } from "@/lib/categories";
import { dayOf, passesFilter, type StatusFilter } from "@/lib/trip";
import { Icon } from "./icons";
import { PlaceCard } from "./place-card";
import type { TripState } from "./use-trip-state";

type Layout = "grid" | "list";
const LAYOUT_KEY = "places-layout";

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
  // Grid or list, remembered on this device.
  const [layout, setLayoutState] = useState<Layout>("grid");
  useEffect(() => {
    const saved = window.localStorage.getItem(LAYOUT_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved === "grid" || saved === "list") setLayoutState(saved);
  }, []);
  const setLayout = (l: Layout) => {
    setLayoutState(l);
    try {
      window.localStorage.setItem(LAYOUT_KEY, l);
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
  };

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

  return (
    <section aria-label="Places">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-36 flex-[1_1_100%] sm:flex-[1_1_200px]">
          <svg
            viewBox="0 0 24 24"
            width={18}
            height={18}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
          >
            <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search places"
            aria-label="Search places"
            className="field pl-10"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusFilter)}
          aria-label="Filter by status"
          className="field w-auto max-w-full min-w-0 flex-1 pr-8 sm:flex-none"
        >
          {STATUS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {onAdd && (
          <button type="button" onClick={onAdd} className="btn btn-primary">
            Add place
          </button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Categories">
        <button
          type="button"
          aria-pressed={category === "all"}
          onClick={() => setCategory("all")}
          className="chip"
        >
          All <span className="chip-count num">{data.places.length}</span>
        </button>
        {CATEGORIES.filter((c) => counts[c.name]).map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={category === c.name}
            onClick={() => setCategory(c.name)}
            className="chip"
          >
            <span style={{ color: category === c.name ? "inherit" : `var(--c-${c.key})` }}>
              <CategoryIcon category={c.name} size={14} />
            </span>
            {c.name} <span className="chip-count num">{counts[c.name]}</span>
          </button>
        ))}
      </div>

      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-2" aria-live="polite">
          {list.length} of {data.places.length} places
        </p>
        <div className="flex rounded-[14px] bg-raised p-1" role="group" aria-label="Layout">
          {(
            [
              ["grid", "Grid", "places"],
              ["list", "List", "list"],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={layout === id}
              onClick={() => setLayout(id)}
              className={`inline-flex h-11 items-center gap-2 rounded-[10px] px-3.5 text-[0.9375rem] font-medium transition-colors ${
                layout === id ? "bg-ink text-page" : "text-ink-2 hover:text-ink"
              }`}
            >
              <Icon name={icon} size={16} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-axis p-8 text-center text-ink-2">
          No places match. Clear the search or the filters.
        </div>
      ) : (
        <div
          className={
            layout === "list"
              ? "flex flex-col gap-3"
              : "grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-4"
          }
          data-layout={layout}
        >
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
              list={layout === "list"}
            />
          ))}
        </div>
      )}
    </section>
  );
}
