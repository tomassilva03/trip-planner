"use client";
import { useState } from "react";
import { useOnline } from "@/components/pwa";
import { useI18n } from "@/i18n/client";
import { bboxOf, saveMapOffline } from "@/lib/offline-map";

/** Downloads the map tiles around all the trip's places for offline use. */
export function SaveMapButton({ points }: { points: [number, number][] }) {
  const online = useOnline();
  const { t: i18n } = useI18n();
  const td = i18n.days;
  const [state, setState] = useState<{ done: number; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const bbox = bboxOf(points);
  if (!bbox) return null;

  const run = async () => {
    if (!navigator.serviceWorker?.controller) {
      setMsg(td.offlineNeedsApp);
      return;
    }
    setMsg(null);
    setState({ done: 0, total: 0 });
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    try {
      const r = await saveMapOffline(
        bbox,
        `https://tiles.openfreemap.org/styles/${dark ? "dark" : "liberty"}`,
        (done, total) => setState({ done, total }),
      );
      setMsg(td.mapSaved(r.saved, r.total));
    } catch {
      setMsg(td.mapSaveFailed);
    } finally {
      setState(null);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <button
        type="button"
        onClick={run}
        disabled={!online || state !== null}
        className="btn btn-sm"
      >
        {state ? td.savingMap(state.done, String(state.total || "?")) : td.saveMap}
      </button>
      {msg && (
        <span role="status" className="text-ink-2">
          {msg}
        </span>
      )}
    </div>
  );
}
