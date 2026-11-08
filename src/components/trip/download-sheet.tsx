"use client";
import { useState } from "react";
import { Icon } from "./icons";
import type { TripState } from "./use-trip-state";

/**
 * Downloads the trip as an Excel file: the itinerary, the budget, and the flights and hotel,
 * as they are on screen now. Built in the browser, so it also works offline.
 */
export function DownloadSheet({
  state,
  className = "btn",
}: {
  state: TripState;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const [{ buildXlsx }, { tripSheets, sheetFileName }] = await Promise.all([
        import("@/lib/xlsx"),
        import("@/lib/trip-sheet"),
      ]);
      const { data, budget } = state;
      const bytes = buildXlsx(tripSheets(data, budget));
      const blob = new Blob([bytes as BlobPart], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = sheetFileName(data.trip.name);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Could not make the spreadsheet. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={run} disabled={busy} className={className}>
        <Icon name="download" size={18} />
        {busy ? "Making the spreadsheet…" : "Download spreadsheet"}
      </button>
      {error && (
        <span role="alert" className="text-sm text-bad">
          {error}
        </span>
      )}
    </span>
  );
}
