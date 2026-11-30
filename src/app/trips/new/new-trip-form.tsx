"use client";
import { useState } from "react";
import { createTrip } from "@/app/trips/trip-actions";
import { DEFAULT_TRIP, Section, TripForm } from "@/components/trip-form";
import { useI18n } from "@/i18n/client";

export function NewTripForm({ trips }: { trips: { id: string; name: string }[] }) {
  const [copyFrom, setCopyFrom] = useState("");
  const { t } = useI18n();
  const ts = t.settings;
  return (
    <TripForm
      initial={DEFAULT_TRIP}
      submitLabel={ts.createTrip}
      autoRates
      onSubmit={(fields) => createTrip(fields, copyFrom || null)}
      extra={
        trips.length > 0 && (
          <Section id="budget" title={ts.budgetTitle} description={ts.budgetCopyText}>
            <label className="field-label">
              {ts.copyBudget}
              <select
                value={copyFrom}
                onChange={(e) => setCopyFrom(e.target.value)}
                className="field"
              >
                <option value="">{ts.emptyBudget}</option>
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
