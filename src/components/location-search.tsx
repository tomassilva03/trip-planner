"use client";
import { useId, useState } from "react";

export type GeoResult = { label: string; lat: number; lng: number };

/** Search box for an address or place, using /api/geocode. Search runs on Enter or the button. */
export function LocationSearch({
  label = "Search for an address or place",
  near,
  onPick,
  defaultQuery = "",
}: {
  label?: string;
  near?: { lat: number; lng: number } | null;
  onPick: (r: GeoResult) => void;
  defaultQuery?: string;
}) {
  const id = useId();
  const [q, setQ] = useState(defaultQuery);
  const [results, setResults] = useState<GeoResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = async () => {
    if (q.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams({ q: q.trim() });
      if (near) {
        params.set("lat", String(near.lat));
        params.set("lng", String(near.lng));
      }
      const res = await fetch(`/api/geocode?${params}`);
      const j = (await res.json()) as { results: GeoResult[]; error?: string };
      setResults(j.results);
      if (j.error) setError(j.error);
    } catch {
      setError("Search is unavailable. Drop a pin on the map instead.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-ink-2">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
          className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-ink"
        />
        <button
          type="button"
          onClick={search}
          disabled={busy}
          className="h-11 rounded-lg border border-line bg-surface px-4 hover:bg-grid disabled:opacity-60"
        >
          {busy ? "Searching…" : "Search"}
        </button>
      </div>
      {error && <p className="text-sm text-bad">{error}</p>}
      {results && results.length === 0 && !error && (
        <p className="text-sm text-ink-2">Nothing found. Try another spelling, or drop a pin.</p>
      )}
      {results && results.length > 0 && (
        <ul
          className="flex flex-col overflow-hidden rounded-lg border border-line"
          aria-label="Search results"
        >
          {results.map((r, i) => (
            <li key={i} className="border-b border-grid last:border-0">
              <button
                type="button"
                onClick={() => {
                  onPick(r);
                  setResults(null);
                }}
                className="w-full px-3 py-2.5 text-left text-sm hover:bg-grid"
              >
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
