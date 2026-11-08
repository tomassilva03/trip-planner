"use client";
import { useState } from "react";
import { createTrip } from "@/app/trips/trip-actions";
import { DEFAULT_TRIP, Section, TripForm } from "@/components/trip-form";

export function NewTripForm({ trips }: { trips: { id: string; name: string }[] }) {
  const [copyFrom, setCopyFrom] = useState("");
  return (
    <TripForm
      initial={DEFAULT_TRIP}
      submitLabel="Create trip"
      onSubmit={(fields) => createTrip(fields, copyFrom || null)}
      extra={
        trips.length > 0 && (
          <Section
            id="budget"
            title="Budget"
            description="Start from another trip's fixed costs, or from nothing. Copied items are marked as estimates until you check them."
          >
            <label className="field-label">
              Start from a copy of another trip’s budget items
              <select
                value={copyFrom}
                onChange={(e) => setCopyFrom(e.target.value)}
                className="field"
              >
                <option value="">No, start with an empty budget</option>
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          </Section>
        )
      }
    />
  );
}
