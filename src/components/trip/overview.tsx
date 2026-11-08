"use client";
import { useMemo, useSyncExternalStore } from "react";
import { CategoryIcon } from "@/components/category-icon";
import { categoryColor } from "@/lib/categories";
import { eur } from "@/lib/format";
import { checklistProgress, nextFlight, todayIn } from "@/lib/travel";
import { dayLabel, type Place } from "@/lib/trip";
import { BoardingPass } from "./boarding-pass";
import { DownloadSheet } from "./download-sheet";
import type { View } from "./trip-app";
import { HotelCard } from "./travel-view";
import type { TripState } from "./use-trip-state";

const noop = () => () => {};

/** Today in the trip's time zone, on the client only (the server's clock is not the trip's). */
export function useToday(timeZone: string): string | null {
  return useSyncExternalStore(
    noop,
    () => todayIn(timeZone),
    () => null,
  );
}

function Card({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={title}
      className={`flex flex-col gap-4 rounded-[20px] border border-line bg-surface p-5 sm:p-6 ${className}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[1.5rem] leading-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A titled block whose content is already a card: no box around a box. */
function Plain({
  title,
  action,
  children,
  className = "",
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={title} className={`flex flex-col ${className}`}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[1.5rem] leading-tight">{title}</h2>
        {action}
      </div>
      <div className="flex-1 [&>*]:h-full">{children}</div>
    </section>
  );
}

function Go({ to, label, onGo }: { to: View; label: string; onGo: (v: View) => void }) {
  return (
    <button
      type="button"
      onClick={() => onGo(to)}
      className="link inline-flex items-center gap-1 text-sm whitespace-nowrap"
    >
      {label}
    </button>
  );
}

export function Overview({ state, onGo }: { state: TripState; onGo: (v: View) => void }) {
  const { data, budget, setDay } = state;
  const t = data.trip;
  const today = useToday(t.timezone);
  const next = today ? nextFlight(data.flights, today) : (data.flights[0] ?? null);
  const progress = checklistProgress(data.checklist);
  const doneAll = progress.reduce((a, s) => a + s.done, 0);
  const totalAll = progress.reduce((a, s) => a + s.total, 0);

  const byId = useMemo(() => new Map(data.places.map((p) => [p.id, p])), [data.places]);
  const onPlan = Object.values(data.plan).reduce((a, ids) => a + ids.length, 0);
  const bothYes = data.places.filter(
    (p) => t.travelers.length > 0 && t.travelers.every((n) => data.votes[p.id]?.[n] === 1),
  ).length;

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <Plain
        title={next ? "Next flight" : "Flights"}
        action={<Go to="travel" label="All flights" onGo={onGo} />}
        className="lg:col-span-7"
      >
        {next ? (
          <BoardingPass f={next} />
        ) : (
          <p className="rounded-[20px] border border-dashed border-axis p-6 text-ink-2">
            {data.flights.length
              ? "All flights have flown."
              : "No flights yet. Add them in Travel."}
          </p>
        )}
      </Plain>

      <Plain
        title="Hotel"
        action={<Go to="travel" label="Hotel details" onGo={onGo} />}
        className="lg:col-span-5"
      >
        <HotelCard state={state} compact />
      </Plain>

      <section aria-labelledby="dbd-title" className="lg:col-span-12">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 id="dbd-title" className="font-display text-[1.5rem] leading-tight">
            Day by day
          </h2>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Go to="days" label="Open the map" onGo={onGo} />
            <DownloadSheet state={state} className="btn btn-sm" />
          </span>
        </div>
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {data.days.map((d) => {
            const stops = (data.plan[d] ?? []).map((id) => byId.get(id)).filter(Boolean) as Place[];
            const lead = stops.find((p) => p.photo_url) ?? stops[0];
            const isToday = d === today;
            return (
              <li key={d}>
                <button
                  type="button"
                  onClick={() => {
                    setDay(d);
                    onGo("days");
                  }}
                  aria-label={`${dayLabel(d)}: ${stops.length} stop${stops.length === 1 ? "" : "s"}${
                    lead ? `, starting with ${lead.name}` : ""
                  }. Open on the map.`}
                  className={`card-link group flex w-full flex-col overflow-hidden rounded-2xl border bg-surface text-left ${
                    isToday ? "border-ink ring-1 ring-ink" : "border-line"
                  }`}
                >
                  <span
                    className="relative block aspect-[4/3] overflow-hidden bg-raised"
                    style={lead ? { ["--c" as string]: categoryColor(lead.category) } : undefined}
                  >
                    {lead?.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={lead.photo_url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        width={400}
                        height={300}
                        className="h-full w-full object-cover transition-transform duration-[600ms] group-hover:scale-[1.03]"
                      />
                    ) : lead ? (
                      <span className="flex h-full items-center justify-center text-[var(--c)]">
                        <CategoryIcon category={lead.category} size={32} />
                      </span>
                    ) : (
                      <span className="flex h-full items-center justify-center text-sm text-muted">
                        Free day
                      </span>
                    )}
                    {isToday && (
                      <span className="absolute top-2 left-2 rounded-full bg-ink px-2 py-0.5 text-xs font-medium text-page">
                        Today
                      </span>
                    )}
                  </span>
                  <span className="flex flex-col px-3 py-2.5">
                    <span className="font-display text-[1.125rem] leading-tight">
                      {dayLabel(d)}
                    </span>
                    <span className="truncate text-xs text-ink-2">
                      {stops.length
                        ? `${stops.length} stop${stops.length === 1 ? "" : "s"}`
                        : "Nothing yet"}
                      {lead ? `, ${lead.name}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <Card
        title="Checklists"
        action={<Go to="travel" label="Open" onGo={onGo} />}
        className="lg:col-span-4"
      >
        <p className="text-ink-2">
          <span className="font-display text-[2rem] leading-none text-ink">{doneAll}</span> of{" "}
          {totalAll} done
        </p>
        <ul className="flex flex-col gap-3">
          {progress.map((s) => (
            <li key={s.id}>
              <div className="flex justify-between text-sm">
                <span>{s.label}</span>
                <span className="text-ink-2">
                  {s.done} of {s.total}
                </span>
              </div>
              <div aria-hidden="true" className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-grid">
                <div
                  className="h-full rounded-full bg-good"
                  style={{ width: s.total ? `${(s.done / s.total) * 100}%` : "0%" }}
                />
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <Card
        title="Budget"
        action={<Go to="budget" label="Open" onGo={onGo} />}
        className="lg:col-span-4"
      >
        <dl className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-sm text-ink-2">Estimated total</dt>
            <dd className="font-display text-[2rem] leading-tight">{eur(budget.total)}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-2">Each</dt>
            <dd className="font-display text-[2rem] leading-tight">{eur(budget.perPerson)}</dd>
          </div>
        </dl>
        {budget.unpriced.length > 0 && (
          <p className="note-warn">
            {budget.unpriced.length} place{budget.unpriced.length === 1 ? " has" : "s have"} no
            price yet.
          </p>
        )}
      </Card>

      <Card
        title="Places"
        action={<Go to="places" label="Open" onGo={onGo} />}
        className="lg:col-span-4"
      >
        <dl className="grid grid-cols-2 gap-3">
          <div>
            <dt className="text-sm text-ink-2">On the plan</dt>
            <dd className="font-display text-[2rem] leading-tight">
              {onPlan}
              <span className="text-[1.125rem] text-ink-2"> of {data.places.length}</span>
            </dd>
          </div>
          <div>
            <dt className="text-sm text-ink-2">Both said yes</dt>
            <dd className="font-display text-[2rem] leading-tight">{bothYes}</dd>
          </div>
        </dl>
        <ul className="flex flex-wrap gap-1.5" aria-label="Places on the plan by category">
          {Object.entries(
            data.places.reduce<Record<string, number>>((a, p) => {
              if (Object.values(data.plan).some((ids) => ids.includes(p.id)))
                a[p.category] = (a[p.category] ?? 0) + 1;
              return a;
            }, {}),
          ).map(([c, n]) => (
            <li
              key={c}
              className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs"
            >
              <span style={{ color: categoryColor(c) }}>
                <CategoryIcon category={c} size={13} />
              </span>
              {c} {n}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
