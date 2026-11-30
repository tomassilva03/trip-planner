"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  saveDays,
  setPriceOverride,
  setVote,
  updateTripNumbers,
  type ActionResult,
} from "@/app/trips/[id]/actions";
import { useTodaysRates } from "@/components/todays-rates";
import { computeBudget } from "@/lib/budget";
import {
  addChecklistItem,
  deleteChecklistItem,
  setChecklistDone,
  setCover,
} from "@/app/trips/[id]/travel-actions";
import type { TripData } from "@/lib/data";
import type { Stage } from "@/lib/travel";
import { useI18n } from "@/i18n/client";
import { serverError } from "@/i18n/server-errors";
import {
  assignPlace,
  canBeOnDay,
  dayLabelLong,
  moveInDay,
  removeFromDay,
  type Plan,
} from "@/lib/trip";

export type Notice = { id: number; text: string; kind: "error" | "info" };

/** Days whose order differs between two plans. */
function changedDays(a: Plan, b: Plan) {
  return Object.keys(b).filter((d) => (a[d] ?? []).join() !== b[d].join());
}

/**
 * Trip state on the client. Every change shows at once, is saved in the background,
 * and is rolled back with a message if the save fails.
 */
export function useTripState(initial: TripData) {
  const { locale, t: msg } = useI18n();
  const tt = msg.trip;
  const [data, setDataState] = useState(initial);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(0);
  // Day shown in the Days panel. Starts on the first day with something planned.
  const [day, setDay] = useState(
    () => initial.days.find((d) => initial.plan[d]?.length) ?? initial.days[0],
  );
  // Latest data for event handlers; updated together with the state so quick taps chain.
  const dataRef = useRef(initial);
  const setData = useCallback((next: TripData) => {
    dataRef.current = next;
    setDataState(next);
  }, []);

  // Place editor: a place id, "new", or closed.
  const [editing, setEditing] = useState<string | null>(null);
  const openEditor = useCallback((placeId: string | null) => setEditing(placeId ?? "new"), []);
  const closeEditor = useCallback(() => setEditing(null), []);
  const get = useCallback(() => dataRef.current, []);

  const say = useCallback((text: string, kind: Notice["kind"] = "error") => {
    setNotice({ id: Date.now(), text, kind });
  }, []);

  const run = useCallback(
    async (next: TripData, save: () => Promise<ActionResult>, failText = tt.saveFailed) => {
      const before = dataRef.current;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        say(tt.offlineReadOnly);
        return;
      }
      setData(next);
      setSaving((n) => n + 1);
      try {
        const res = await save();
        if (!res.ok) {
          setData(before);
          say(`${failText} (${serverError(res.error, locale)})`);
        }
      } catch {
        setData(before);
        say(failText);
      } finally {
        setSaving((n) => n - 1);
      }
    },
    [say, setData, tt, locale],
  );

  // Today's ECB rates, fetched when an editor opens the trip and saved if they changed.
  const todaysRates = useTodaysRates(initial.canEdit);
  const ratesApplied = useRef(false);
  useEffect(() => {
    if (todaysRates.kind !== "ok" || ratesApplied.current) return;
    ratesApplied.current = true;
    const cur = dataRef.current;
    const rates = {
      usd_to_eur: todaysRates.rates.usd_to_eur,
      gbp_to_eur: todaysRates.rates.gbp_to_eur,
    };
    if (cur.trip.usd_to_eur === rates.usd_to_eur && cur.trip.gbp_to_eur === rates.gbp_to_eur)
      return;
    void run({ ...cur, trip: { ...cur.trip, ...rates } }, () =>
      updateTripNumbers({ tripId: cur.trip.id, ...rates }),
    );
  }, [todaysRates, run]);

  const updatePlan = useCallback(
    (plan: Plan, removed: string[] = []) => {
      const cur = dataRef.current;
      const days = changedDays(cur.plan, plan).map((date) => ({ date, placeIds: plan[date] }));
      if (!days.length && !removed.length) return;
      return run({ ...cur, plan }, () => saveDays({ tripId: cur.trip.id, days, removed }));
    },
    [run],
  );

  const actions = useMemo(
    () => ({
      /** Toggle a place on a day (moves it if it is on another day). */
      assign(placeId: string, day: string) {
        const cur = dataRef.current;
        const place = cur.places.find((p) => p.id === placeId);
        if (!place || !canBeOnDay(place, day)) return;
        const plan = assignPlace(cur.plan, placeId, day);
        const nowOn = Object.values(plan).some((ids) => ids.includes(placeId));
        if (nowOn) setDay(day);
        return updatePlan(plan, nowOn ? [] : [placeId]);
      },
      move(day: string, from: number, to: number) {
        return updatePlan(moveInDay(dataRef.current.plan, day, from, to));
      },
      /** Moves a place to another day (at the end), staying on the day being viewed. */
      moveToDay(placeId: string, day: string) {
        const cur = dataRef.current;
        const place = cur.places.find((p) => p.id === placeId);
        if (!place || !canBeOnDay(place, day) || cur.plan[day]?.includes(placeId)) return;
        say(msg.days.movedTo(place.name, dayLabelLong(day, locale)), "info");
        return updatePlan(assignPlace(cur.plan, placeId, day));
      },
      remove(day: string, index: number) {
        const cur = dataRef.current;
        const id = cur.plan[day]?.[index];
        if (!id) return;
        return updatePlan(removeFromDay(cur.plan, day, index), [id]);
      },
      vote(placeId: string, person: string) {
        const cur = dataRef.current;
        const value = ((cur.votes[placeId]?.[person] ?? 0) + 1) % 4;
        const votes = { ...cur.votes, [placeId]: { ...cur.votes[placeId], [person]: value } };
        return run({ ...cur, votes }, () => setVote({ placeId, person, value }));
      },
      setPrice(placeId: string, price: number | null) {
        const cur = dataRef.current;
        const places = cur.places.map((p) =>
          p.id === placeId ? { ...p, cost_override_usd_pp: price } : p,
        );
        return run({ ...cur, places }, () => setPriceOverride({ placeId, price }));
      },
      /** Ticks or unticks a checklist item. */
      toggleCheck(id: string) {
        const cur = dataRef.current;
        const item = cur.checklist.find((i) => i.id === id);
        if (!item) return;
        const checklist = cur.checklist.map((i) => (i.id === id ? { ...i, done: !i.done } : i));
        return run({ ...cur, checklist }, () =>
          setChecklistDone({ tripId: cur.trip.id, id, done: !item.done }),
        );
      },
      removeCheck(id: string) {
        const cur = dataRef.current;
        const checklist = cur.checklist.filter((i) => i.id !== id);
        return run({ ...cur, checklist }, () => deleteChecklistItem({ tripId: cur.trip.id, id }));
      },
      /** Adds an item at the end of a stage. Resolves true once saved. */
      async addCheck(stage: Stage, text: string): Promise<boolean> {
        const cur = dataRef.current;
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          say(tt.offlineReadOnly);
          return false;
        }
        setSaving((n) => n + 1);
        try {
          const res = await addChecklistItem({ tripId: cur.trip.id, stage, text });
          if (!res.ok) {
            say(tt.addFailed(serverError(res.error, locale)));
            return false;
          }
          const now = dataRef.current;
          const position =
            Math.max(-1, ...now.checklist.filter((i) => i.stage === stage).map((i) => i.position)) +
            1;
          setData({
            ...now,
            checklist: [
              ...now.checklist,
              {
                id: res.id,
                trip_id: now.trip.id,
                stage,
                text: text.trim(),
                done: false,
                position,
                created_at: new Date().toISOString(),
              },
            ],
          });
          return true;
        } catch {
          say(tt.addFailedConnection);
          return false;
        } finally {
          setSaving((n) => n - 1);
        }
      },
      /** Chooses the place whose photo heads the trip (null = automatic). */
      setCover(placeId: string | null) {
        const cur = dataRef.current;
        return run({ ...cur, trip: { ...cur.trip, cover_place_id: placeId } }, () =>
          setCover({ tripId: cur.trip.id, placeId }),
        );
      },
    }),
    [run, updatePlan, say, setData, tt, locale, msg.days],
  );

  const budget = useMemo(
    () => computeBudget(data.trip, data.budgetItems, data.places, data.plan),
    [data],
  );

  return {
    data,
    get,
    setData,
    editing,
    openEditor,
    closeEditor,
    day,
    setDay,
    actions,
    budget,
    notice,
    setNotice,
    saving: saving > 0,
    todaysRates,
    run,
    say,
  };
}

export type TripState = ReturnType<typeof useTripState>;
