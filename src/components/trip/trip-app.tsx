"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { eur } from "@/lib/format";
import { coverPlace } from "@/lib/travel";
import { dateRangeText, type Plan } from "@/lib/trip";
import type { TripData } from "@/lib/data";
import { Icon, type IconName } from "./icons";
import { Overview, useToday } from "./overview";
import { PlaceForm } from "./place-form";
import { PlacesView } from "./places-view";
import { TravelView } from "./travel-view";
import { useTripState, type TripState } from "./use-trip-state";
import { tripMoment } from "@/lib/travel";
import { useI18n } from "@/i18n/client";

export type View = "overview" | "places" | "days" | "budget" | "travel";
const VIEWS: { id: View; icon: IconName }[] = [
  { id: "overview", icon: "overview" },
  { id: "places", icon: "places" },
  { id: "days", icon: "days" },
  { id: "budget", icon: "budget" },
  { id: "travel", icon: "travel" },
];
const isView = (v: string | null): v is View => VIEWS.some((x) => x.id === v);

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
  const { locale, t: msg } = useI18n();
  const tt = msg.trip;
  const { data, budget, notice, setNotice } = state;
  const [view, setViewState] = useState<View>("overview");

  // Remember the view in the URL so a reload opens the same tab.
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isView(v)) setViewState(v);
  }, []);
  const setView = (v: View) => {
    setViewState(v);
    const url = new URL(window.location.href);
    url.searchParams.set("view", v);
    window.history.replaceState(null, "", url);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice, setNotice]);

  const t = data.trip;
  const cover = coverPlace(t, data.places);
  const today = useToday(t.timezone);
  const m = today ? tripMoment(t.start_date, t.end_date, today) : null;
  const moment = !m
    ? null
    : m.kind === "before"
      ? m.days === 1
        ? tt.tomorrow
        : tt.inDays(m.days)
      : m.kind === "during"
        ? tt.dayOf(m.day, m.of)
        : tt.tripOver;
  const tall = view === "overview";

  return (
    <div
      data-view={view}
      data-saving={state.saving ? "true" : "false"}
      className="min-h-dvh pb-28 lg:pb-16"
    >
      {/* The cover: the trip's photograph, its name over it, and the way back and to settings. */}
      <div
        className={`relative overflow-hidden bg-[#1f2a37] ${
          tall ? "h-[340px] sm:h-[420px] lg:h-[460px]" : "h-[200px] sm:h-[220px]"
        }`}
      >
        {cover?.photo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover.photo_url}
            alt=""
            width={1600}
            height={900}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_12_16/0.82),rgb(10_12_16/0.3)_45%,rgb(10_12_16/0.45))]"
        />
        <div className="relative mx-auto flex h-full max-w-[1320px] flex-col px-4 text-white lg:px-6">
          <div className="flex items-center justify-between gap-3 pt-3 sm:pt-4">
            <Link href="/" className="btn btn-glass btn-sm">
              <Icon name="back" size={18} />
              {tt.allTrips}
            </Link>
            {headerExtra}
          </div>
          <div className={`mt-auto ${tall ? "pb-16 sm:pb-20" : "pb-12 sm:pb-14"}`}>
            {tall && moment && (
              <p className="mb-3 inline-block rounded-full bg-white/95 px-3 py-1 text-sm font-medium text-[#1d2125]">
                {moment}
              </p>
            )}
            <h1
              data-enter
              className={`font-display leading-[1.02] text-white ${
                tall
                  ? "text-[2.75rem] sm:text-[4rem] lg:text-[4.75rem]"
                  : "text-[2rem] sm:text-[2.5rem]"
              }`}
            >
              {t.name}
            </h1>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.9375rem] text-white/90">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="calendar" size={16} />
                {dateRangeText(t.start_date, t.end_date, locale)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Icon name="people" size={16} />
                {t.travelers.join(" & ")}
              </span>
            </p>
          </div>
        </div>
        {cover?.photo_credit && (
          <p className="absolute right-3 bottom-2 hidden max-w-[40%] truncate text-xs text-white/90 sm:block">
            {tt.photo} {cover.name}, {cover.photo_credit}
            {cover.photo_license ? `, ${cover.photo_license}` : ""}
          </p>
        )}
      </div>

      {/* The totals sit on the cover's edge. */}
      <div className="relative z-10 mx-auto -mt-9 max-w-[1320px] px-4 lg:px-6">
        <dl
          data-enter="2"
          className="grid grid-cols-[1.3fr_1fr_1fr] divide-x divide-line rounded-2xl border border-line bg-surface shadow-[var(--lift)] sm:inline-grid sm:min-w-[520px]"
        >
          <Stat
            value={eur(budget.total, locale)}
            label={tt.estimatedTotal(t.travelers.length)}
            testId="hdr-total"
            strong
          />
          <Stat value={eur(budget.perPerson, locale)} label={tt.each} testId="hdr-each" />
          <Stat
            value={String(plannedCount(data.plan))}
            label={tt.placesOnPlan}
            testId="hdr-count"
          />
        </dl>
        {cover?.photo_credit && (
          <p className="mt-2 truncate text-xs text-muted sm:hidden">
            {tt.photo} {cover.name}, {cover.photo_credit}
            {cover.photo_license ? `, ${cover.photo_license}` : ""}
          </p>
        )}
      </div>

      <nav
        aria-label={tt.sections}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-0 lg:bottom-auto lg:mt-6 lg:border-t-0 lg:border-b lg:bg-page lg:pb-0"
      >
        <div className="mx-auto flex max-w-[1320px] lg:gap-1 lg:px-6">
          {VIEWS.map((v) => {
            const on = view === v.id;
            return (
              <button
                key={v.id}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => setView(v.id)}
                className={`relative flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[0.8125rem] lg:h-14 lg:flex-none lg:flex-row lg:gap-2 lg:px-4 lg:text-[0.9375rem] ${
                  on ? "font-medium text-ink" : "text-ink-2 hover:text-ink"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 h-[3px] w-10 rounded-b-full lg:top-auto lg:bottom-0 lg:h-[2px] lg:w-auto lg:rounded-none lg:inset-x-3 ${
                    on ? "bg-ink" : ""
                  }`}
                />
                <Icon
                  name={v.icon}
                  size={22}
                  strokeWidth={on ? 2 : 1.6}
                  className="lg:h-[18px] lg:w-[18px]"
                />
                {tt[v.id]}
              </button>
            );
          })}
        </div>
      </nav>

      <main className="mx-auto max-w-[1320px] px-4 pt-6 lg:px-6 lg:pt-8">
        {view === "overview" && <Overview state={state} onGo={setView} />}
        {view === "places" && (
          <PlacesView
            state={state}
            onEdit={data.canEdit ? state.openEditor : undefined}
            onAdd={data.canEdit ? () => state.openEditor(null) : undefined}
          />
        )}
        {view === "days" && <section aria-label={tt.plan}>{panels.days(state)}</section>}
        {view === "budget" && <section aria-label={tt.plan}>{panels.budget(state)}</section>}
        {view === "travel" && <TravelView state={state} />}
      </main>

      {state.editing && data.canEdit && (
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
    <div className="flex min-w-0 flex-col-reverse justify-end px-3 py-3 sm:px-5">
      <dt className="mt-0.5 text-xs leading-tight text-muted">{label}</dt>
      <dd
        className={`font-display leading-none ${strong ? "text-[1.75rem] sm:text-[2rem]" : "text-[1.5rem] sm:text-[1.75rem]"}`}
        data-testid={testId}
      >
        {value}
      </dd>
    </div>
  );
}
