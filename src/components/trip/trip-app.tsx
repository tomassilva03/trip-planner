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
const VIEWS: { id: View; label: string }[] = [
  { id: "places", label: "Places" },
  { id: "days", label: "Days & map" },
  { id: "budget", label: "Budget" },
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
    `h-10 rounded-lg border px-3 text-sm ${
      on
        ? "border-accent bg-accent-soft text-ink"
        : "border-line bg-surface text-ink-2 hover:bg-grid"
    }`;

  return (
    <div
      data-view={view}
      data-saving={state.saving ? "true" : "false"}
      className="min-h-dvh pb-24 lg:pb-0"
    >
      <header className="border-b border-line bg-[color-mix(in_srgb,var(--page)_94%,transparent)] backdrop-blur lg:sticky lg:top-0 lg:z-30">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm">
              <Link href="/" className="text-accent underline-offset-2 hover:underline">
                ← All trips
              </Link>
            </p>
            <h1 className="text-lg font-semibold">{t.name}</h1>
            <p className="text-xs text-ink-2">
              {dateRangeText(t.start_date, t.end_date)} · {t.travelers.join(" & ")}
              {t.hotel_name ? ` · ${t.hotel_name}` : ""}
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center justify-between gap-4 lg:ml-auto lg:w-auto lg:justify-end">
            <Stat
              value={eur(budget.total)}
              label={`estimated total, ${t.travelers.length === 2 ? "both" : "all"}`}
              testId="hdr-total"
            />
            <Stat value={eur(budget.perPerson)} label="each" testId="hdr-each" />
            <Stat
              value={String(plannedCount(data.plan))}
              label="places on the plan"
              testId="hdr-count"
            />
            {headerExtra}
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1320px] items-start gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_500px]">
        <div className={view === "places" ? "" : "hidden lg:block"}>
          <PlacesView
            state={state}
            onEdit={state.openEditor}
            onAdd={() => state.openEditor(null)}
          />
        </div>
        <aside
          aria-label="Plan"
          className={`rounded-xl border border-line bg-surface p-3.5 lg:sticky lg:top-[92px] lg:max-h-[calc(100dvh-108px)] lg:overflow-auto ${
            view === "places" ? "hidden lg:block" : ""
          }`}
        >
          <div className="mb-3 hidden gap-1.5 lg:flex" role="tablist" aria-label="Plan views">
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
        className="fixed inset-x-0 bottom-0 z-30 flex gap-1.5 border-t border-line bg-surface px-2 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] lg:hidden"
      >
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-current={view === v.id ? "page" : undefined}
            onClick={() => {
              setView(v.id);
              window.scrollTo(0, 0);
            }}
            className={`h-12 flex-1 rounded-xl text-sm ${
              view === v.id ? "bg-accent-soft font-semibold text-ink" : "text-ink-2"
            }`}
          >
            {v.label}
          </button>
        ))}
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
            className={`pointer-events-auto max-w-md rounded-lg px-4 py-3 text-sm shadow-lg ${
              notice.kind === "error" ? "bg-bad text-white" : "bg-ink text-page"
            }`}
          >
            {notice.text}
          </p>
        )}
      </div>
    </div>
  );
}

function Stat({ value, label, testId }: { value: string; label: string; testId: string }) {
  return (
    <div>
      <span className="block text-xl font-semibold tabular-nums" data-testid={testId}>
        {value}
      </span>
      <span className="block text-[11px] text-ink-2">{label}</span>
    </div>
  );
}
