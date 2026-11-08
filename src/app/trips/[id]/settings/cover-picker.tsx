"use client";
import { useState } from "react";
import { setCover } from "@/app/trips/[id]/travel-actions";

/** Chooses which place's photo heads the trip. Saved as soon as it changes. */
export function CoverPicker({
  tripId,
  current,
  places,
}: {
  tripId: string;
  current: string | null;
  places: { id: string; name: string }[];
}) {
  const [value, setValue] = useState(current ?? "");
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  const change = async (next: string) => {
    const before = value;
    setValue(next);
    setMsg(null);
    const res = await setCover({ tripId, placeId: next || null }).catch(() => null);
    if (res?.ok) setMsg({ text: "Cover photo saved.", error: false });
    else {
      setValue(before);
      setMsg({ text: "Could not save the cover photo. Try again.", error: true });
    }
  };

  return (
    <section aria-labelledby="cover-title" className="panel flex flex-col gap-3 p-5">
      <h2 id="cover-title" className="font-display text-xl">
        Cover photo
      </h2>
      <label className="field-label">
        The photo at the top of the trip
        <select className="field" value={value} onChange={(e) => change(e.target.value)}>
          <option value="">Chosen for you (the first landmark with a photo)</option>
          {places.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <p role="status" className={`text-sm ${msg?.error ? "text-bad" : "text-ink-2"}`}>
        {msg?.text ?? ""}
      </p>
    </section>
  );
}
