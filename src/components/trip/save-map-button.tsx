"use client";
import { useState } from "react";
import { useOnline } from "@/components/pwa";
import { bboxOf, saveMapOffline } from "@/lib/offline-map";

/** Downloads the map tiles around all the trip's places for offline use. */
export function SaveMapButton({ points }: { points: [number, number][] }) {
  const online = useOnline();
  const [state, setState] = useState<{ done: number; total: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const bbox = bboxOf(points);
  if (!bbox) return null;

  const run = async () => {
    if (!navigator.serviceWorker?.controller) {
      setMsg("Offline maps need the app version of the site (it is on once the site is deployed).");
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
      setMsg(`Map saved for offline use (${r.saved} of ${r.total} files).`);
    } catch {
      setMsg("Could not save the map. Try again with a better connection.");
    } finally {
      setState(null);
    }
  };

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
      <button
        type="button"
        onClick={run}
        disabled={!online || state !== null}
        className="h-10 rounded-lg border border-line bg-surface px-3 hover:bg-grid disabled:opacity-50"
      >
        {state
          ? `Saving map… ${state.done} / ${state.total || "?"}`
          : "Save the map for offline use"}
      </button>
      {msg && (
        <span role="status" className="text-ink-2">
          {msg}
        </span>
      )}
    </div>
  );
}
