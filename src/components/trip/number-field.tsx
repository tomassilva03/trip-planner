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
  className = "w-24",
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
    <label className="flex flex-col gap-1 text-xs text-ink-2">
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
        className={`h-10 rounded-md border border-line bg-surface px-2 text-base text-ink ${className}`}
      />
    </label>
  );
}
