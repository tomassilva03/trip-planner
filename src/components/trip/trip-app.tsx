"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { eur } from "@/lib/format";
import { dateRangeText, type Plan } from "@/lib/trip";
import type { TripData } from "@/lib/data";
import { PlaceForm } from "./place-form";
import { PlacesView } from "./places-view";
import { useTripState, type TripState } from "./use-trip-state";

export type View = "places" | "days" | "budget";
const VIEWS: { id: View; label: string; icon: string }[] = [
  { id: "places", label: "Places", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  {
    id: "days",
    label: "Days & map",
    icon: "M5 3h4v4H5zM7 7v4a3 3 0 0 0 3 3h4a3 3 0 0 1 3 3v1M17 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  },
  {
    id: "budget",
    label: "Budget",
    icon: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3",
  },
];

export type PanelRenderers = {
  days: (s: TripState) => ReactNode;
  budget: (s: TripState) => ReactNode;
};

const plannedCount = (plan: Plan) => Object.values(plan).reduce((a, ids) => a + ids.length, 0);

export function TripApp({
  initial,
  panels,
  headerExtra,
}: {
  initial: TripData;
  panels: PanelRenderers;
  headerExtra?: ReactNode;
}) {
  const state = useTripState(initial);
  const { data, budget, notice, setNotice } = state;
  const [view, setViewState] = useState<View>("days");

  // Remember the view in the URL so a reload opens the same tab.
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (v === "places" || v === "days" || v === "budget") setViewState(v);
  }, []);
  const setView = (v: View) => {
    setViewState(v);
    const url = new URL(window.location.href);
    url.searchParams.set("view", v);
    window.history.replaceState(null, "", url);
  };

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice, setNotice]);

  const t = data.trip;
  const panelView = view === "budget" ? "budget" : "days";
  const tab = (on: boolean) =>
    `h-10 flex-1 rounded-lg px-3 text-[0.9375rem] transition-colors ${
      on ? "bg-surface font-semibold text-ink shadow-card" : "text-ink-2 hover:text-ink"
    }`;

  return (
    <div
      data-view={view}
      data-saving={state.saving ? "true" : "false"}
      className="min-h-dvh pb-24 lg:pb-0"
    >
      <header className="border-b border-line bg-[color-mix(in_srgb,var(--page)_92%,transparent)] backdrop-blur-md lg:sticky lg:top-0 lg:z-30">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-8 gap-y-4 px-4 pt-3 pb-4 lg:py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <Link href="/" className="link text-sm">
                ← All trips
              </Link>
              <div className="lg:hidden">{headerExtra}</div>
            </div>
            <h1 className="font-display mt-1 text-[1.875rem] leading-tight font-semibold lg:text-[1.75rem]">
              {t.name}
            </h1>
            <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-ink-2">
              <MetaItem icon="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4">
                {dateRangeText(t.start_date, t.end_date)}
              </MetaItem>
              <MetaItem icon="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 2.7-5 6-5s6 2 6 5M16 5.5a3 3 0 0 1 0 5.5M18 15c2 .6 3 2.3 3 5">
                {t.travelers.join(" & ")}
              </MetaItem>
              {t.hotel_name && (
                <MetaItem icon="M3 19V7M3 13h18v6M21 19v-6a3 3 0 0 0-3-3h-7v3M7 11.5a1.5 1.5 0 1 0 0-.01">
                  {t.hotel_name}
                </MetaItem>
              )}
            </p>
          </div>
          <div className="flex w-full items-center gap-4 lg:w-auto">
            <dl className="grid flex-1 grid-cols-[1.3fr_1fr_1fr] divide-x divide-line rounded-xl border border-line bg-surface shadow-card lg:flex-none">
              <Stat
                value={eur(budget.total)}
                label={`estimated total, ${t.travelers.length === 2 ? "both" : "all"}`}
                testId="hdr-total"
                strong
              />
              <Stat value={eur(budget.perPerson)} label="each" testId="hdr-each" />
              <Stat
                value={String(plannedCount(data.plan))}
                label="places on the plan"
                testId="hdr-count"
              />
            </dl>
            <div className="hidden lg:block">{headerExtra}</div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1320px] grid-cols-[minmax(0,1fr)] items-start gap-5 px-4 pt-4 pb-6 lg:grid-cols-[minmax(0,1fr)_500px]">
        <div className={view === "places" ? "" : "hidden lg:block"}>
          <PlacesView
            state={state}
            onEdit={state.openEditor}
            onAdd={() => state.openEditor(null)}
          />
        </div>
        <aside
          aria-label="Plan"
          className={`panel p-4 lg:sticky lg:top-[112px] lg:max-h-[calc(100dvh-128px)] lg:overflow-auto ${
            view === "places" ? "hidden lg:block" : ""
          }`}
        >
          <div
            className="mb-4 hidden gap-1 rounded-xl bg-grid p-1 lg:flex"
            role="tablist"
            aria-label="Plan views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={panelView === "days"}
              className={tab(panelView === "days")}
              onClick={() => setView("days")}
            >
              Days &amp; map
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panelView === "budget"}
              className={tab(panelView === "budget")}
              onClick={() => setView("budget")}
            >
              Budget
            </button>
          </div>
          {panelView === "budget" ? panels.budget(state) : panels.days(state)}
        </aside>
      </div>

      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-[color-mix(in_srgb,var(--surface)_94%,transparent)] px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        {VIEWS.map((v) => {
          const on = view === v.id;
          return (
            <button
              key={v.id}
              type="button"
              aria-current={on ? "page" : undefined}
              onClick={() => {
                setView(v.id);
                window.scrollTo(0, 0);
              }}
              className={`relative flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[0.8125rem] ${
                on ? "font-semibold text-accent-ink" : "text-ink-2"
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0 h-[3px] w-10 rounded-b-full ${on ? "bg-accent" : ""}`}
              />
              <svg
                viewBox="0 0 24 24"
                width={22}
                height={22}
                fill="none"
                stroke="currentColor"
                strokeWidth={on ? 2 : 1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={v.icon} />
              </svg>
              {v.label}
            </button>
          );
        })}
      </nav>

      {state.editing && (
        <PlaceForm
          key={state.editing}
          state={state}
          placeId={state.editing === "new" ? null : state.editing}
          onClose={state.closeEditor}
        />
      )}

      <div
        aria-live="assertive"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6"
      >
        {notice && (
          <p
            role="status"
            className={`pointer-events-auto max-w-md rounded-xl px-4 py-3 text-sm font-medium shadow-lg ${
              notice.kind === "error" ? "bg-bad text-white dark:text-[#1a0b0a]" : "bg-ink text-page"
            }`}
          >
            {notice.text}
          </p>
        )}
      </div>
    </div>
  );
}

function Stat({
  value,
  label,
  testId,
  strong = false,
}: {
  value: string;
  label: string;
  testId: string;
  strong?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col-reverse px-3 py-2 lg:px-4">
      <dt className="text-xs leading-tight text-ink-2">{label}</dt>
      <dd
        className={`font-display leading-tight font-semibold ${strong ? "text-[1.5rem] text-accent-ink" : "text-[1.375rem]"}`}
        data-testid={testId}
      >
        {value}
      </dd>
    </div>
  );
}

function MetaItem({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg
        viewBox="0 0 24 24"
        width={15}
        height={15}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="shrink-0 text-muted"
      >
        <path d={icon} />
      </svg>
      {children}
    </span>
  );
}
