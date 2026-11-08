"use client";
import { useState } from "react";
import { setCover } from "@/app/trips/[id]/travel-actions";
import { useI18n } from "@/i18n/client";

export type CoverOption = { id: string; name: string; photo_url: string };

/** Chooses which place's photo heads the trip, from the photos themselves. Saved at once. */
export function CoverPicker({
  tripId,
  current,
  places,
}: {
  tripId: string;
  current: string | null;
  places: CoverOption[];
}) {
  const { t } = useI18n();
  const ts = t.settings;
  const [value, setValue] = useState(current ?? "");
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);
  const [all, setAll] = useState(false);
  const FIRST = 9;

  const change = async (next: string) => {
    const before = value;
    setValue(next);
    setMsg(null);
    const res = await setCover({ tripId, placeId: next || null }).catch(() => null);
    if (res?.ok) setMsg({ text: ts.coverSaved, error: false });
    else {
      setValue(before);
      setMsg({ text: ts.coverFailed, error: true });
    }
  };

  if (!places.length) return <p className="text-ink-2">{ts.noPhotos}</p>;

  const option = (id: string, label: string, url: string | null) => {
    const on = value === id;
    return (
      <label
        key={id || "auto"}
        className={`group relative cursor-pointer overflow-hidden rounded-xl border-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${
          on ? "border-ink" : "border-transparent"
        }`}
      >
        <input
          type="radio"
          name="cover"
          value={id}
          checked={on}
          onChange={() => change(id)}
          className="sr-only"
        />
        <span className="block aspect-[4/3] bg-raised">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt=""
              loading="lazy"
              width={240}
              height={180}
              className="h-full w-full object-cover transition-transform duration-[600ms] group-hover:scale-[1.03]"
            />
          ) : (
            <span className="flex h-full items-center justify-center px-2 text-center text-sm text-ink-2">
              {ts.firstLandmark}
            </span>
          )}
        </span>
        <span className="flex items-center gap-1.5 px-2 py-1.5 text-sm">
          {on && (
            <span aria-hidden="true" className="font-medium">
              ✓
            </span>
          )}
          <span className="truncate">{label}</span>
        </span>
      </label>
    );
  };

  return (
    <fieldset>
      <legend className="sr-only">{ts.coverTitle}</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {option("", ts.chosenForYou, null)}
        {/* The saved photo shows first, then the others in name order; clicks do not reorder. */}
        {[...places]
          .sort((a, b) => (a.id === current ? -1 : b.id === current ? 1 : 0))
          .slice(0, all ? undefined : FIRST)
          .map((p) => option(p.id, p.name, p.photo_url))}
      </div>
      {places.length > FIRST && (
        <button type="button" className="btn btn-sm mt-3" onClick={() => setAll(!all)}>
          {all ? ts.showFewerPhotos : ts.showAllPhotos(places.length)}
        </button>
      )}
      <p role="status" className={`mt-3 min-h-5 text-sm ${msg?.error ? "text-bad" : "text-ink-2"}`}>
        {msg?.text ?? ""}
      </p>
    </fieldset>
  );
}
