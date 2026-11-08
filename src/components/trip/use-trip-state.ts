"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import { saveDays, setPriceOverride, setVote, type ActionResult } from "@/app/trips/[id]/actions";
import { computeBudget } from "@/lib/budget";
import type { TripData } from "@/lib/data";
import { assignPlace, canBeOnDay, moveInDay, removeFromDay, type Plan } from "@/lib/trip";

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
    async (
      next: TripData,
      save: () => Promise<ActionResult>,
      failText = "Could not save that change. Check the connection and try again.",
    ) => {
      const before = dataRef.current;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        say("You are offline, so the plan is read only for now.");
        return;
      }
      setData(next);
      setSaving((n) => n + 1);
      try {
        const res = await save();
        if (!res.ok) {
          setData(before);
          say(`${failText} (${res.error})`);
        }
      } catch {
        setData(before);
        say(failText);
      } finally {
        setSaving((n) => n - 1);
      }
    },
    [say, setData],
  );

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
    }),
    [run, updatePlan],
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
    run,
    say,
  };
}

export type TripState = ReturnType<typeof useTripState>;
