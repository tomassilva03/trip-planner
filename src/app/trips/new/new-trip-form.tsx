"use client";
import { useState } from "react";
import { createTrip } from "@/app/trips/trip-actions";
import { DEFAULT_TRIP, TripForm } from "@/components/trip-form";

export function NewTripForm({ trips }: { trips: { id: string; name: string }[] }) {
  const [copyFrom, setCopyFrom] = useState("");
  return (
    <TripForm
      initial={DEFAULT_TRIP}
      submitLabel="Create trip"
      onSubmit={(fields) => createTrip(fields, copyFrom || null)}
      extra={
        trips.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-base font-semibold">Budget</h2>
            <label className="flex flex-col gap-1 text-sm text-ink-2">
              Start from a copy of another trip’s budget items
              <select
                value={copyFrom}
                onChange={(e) => setCopyFrom(e.target.value)}
                className="h-11 rounded-lg border border-line bg-surface px-3 text-ink"
              >
                <option value="">No, start with an empty budget</option>
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs text-muted">
              Copied items are marked as estimates until you check the prices for this trip.
            </p>
          </section>
        )
      }
    />
  );
}
