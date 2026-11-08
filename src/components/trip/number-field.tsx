"use client";
import { useState } from "react";

/** Number input that commits on blur or Enter, and ignores values outside [min, max]. */
export function NumberField({
  label,
  value,
  min,
  max,
  step = "any",
  onCommit,
  className = "w-full",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: string;
  onCommit: (v: number) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const v = Number(draft.replace(",", "."));
    setDraft(null);
    if (draft.trim() !== "" && Number.isFinite(v) && v >= min && v <= max && v !== value) {
      onCommit(v);
    }
  };
  return (
    <label className="field-label text-[0.8125rem] leading-tight">
      {label}
      <input
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={draft ?? String(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setDraft(null);
        }}
        className={`field mt-auto h-10 px-2.5 text-base tabular-nums ${className}`}
      />
    </label>
  );
}
