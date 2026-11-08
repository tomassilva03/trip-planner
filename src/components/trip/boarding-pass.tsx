import type { ReactNode } from "react";
import { dayLabelLong } from "@/lib/trip";
import { hhmm, legLabel, type FlightRow } from "@/lib/travel";
import { Icon } from "./icons";

const ARRIVES = ["", "next day", "2 days later"];

/** A flight as a boarding pass: codes large, times under them, the stub on the right. */
export function BoardingPass({ f, action }: { f: FlightRow; action?: ReactNode }) {
  const arrives = ARRIVES[f.arrive_day_offset] ?? "";
  return (
    <article
      className="relative grid overflow-hidden rounded-[20px] border border-line bg-surface sm:grid-cols-[minmax(0,1fr)_auto]"
      aria-label={`${legLabel(f.leg)}: ${f.from_code} to ${f.to_code}, ${dayLabelLong(f.flight_date)}`}
      data-testid="flight"
    >
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-sm font-medium text-ink">
            {legLabel(f.leg)}
            <span className="text-muted"> · {dayLabelLong(f.flight_date)}</span>
          </p>
          {f.airline && <p className="text-sm text-ink-2">{f.airline}</p>}
        </div>

        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <div className="min-w-0">
            <p className="font-display text-[2.25rem] leading-none sm:text-[3.25rem]">
              {f.from_code}
            </p>
            {f.from_name && <p className="mt-1 truncate text-sm text-ink-2">{f.from_name}</p>}
          </div>
          <div className="flex flex-col items-center gap-1 text-muted">
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-px w-3 bg-axis sm:w-12" />
              <Icon name="plane" size={20} className="rotate-90 text-ink" />
              <span aria-hidden="true" className="h-px w-3 bg-axis sm:w-12" />
            </span>
            <span className="text-xs whitespace-nowrap">{f.stops ?? "Direct"}</span>
          </div>
          <div className="min-w-0 text-right">
            <p className="font-display text-[2.25rem] leading-none sm:text-[3.25rem]">
              {f.to_code}
            </p>
            {f.to_name && <p className="mt-1 truncate text-sm text-ink-2">{f.to_name}</p>}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-dashed border-axis pt-4">
          <div>
            <dt className="text-xs text-muted">Departs</dt>
            <dd className="font-display text-[1.5rem] leading-tight">{hhmm(f.depart_time)}</dd>
          </div>
          <div className="text-right">
            <dt className="text-xs text-muted">Arrives{arrives ? `, ${arrives}` : ""}</dt>
            <dd className="font-display text-[1.5rem] leading-tight">{hhmm(f.arrive_time)}</dd>
          </div>
        </dl>
        {f.note && <p className="mt-3 text-sm text-ink-2">{f.note}</p>}
      </div>

      {/* The stub: perforated edge, the references, the action. */}
      <div className="relative flex flex-row flex-wrap items-center justify-between gap-3 border-t border-dashed border-axis bg-raised px-5 py-4 sm:w-48 sm:flex-col sm:items-start sm:justify-between sm:border-t-0 sm:border-l sm:py-6">
        <span
          aria-hidden="true"
          className="absolute -top-3 -left-3 hidden h-6 w-6 rounded-full border border-line bg-page sm:block"
        />
        <span
          aria-hidden="true"
          className="absolute -bottom-3 -left-3 hidden h-6 w-6 rounded-full border border-line bg-page sm:block"
        />
        <dl className="flex gap-6 sm:flex-col sm:gap-3">
          <div>
            <dt className="text-xs text-muted">Flight</dt>
            <dd className="font-mono text-sm">{f.flight_number ?? "Not set"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Booking</dt>
            <dd className="font-mono text-sm">{f.booking_ref ?? "Not set"}</dd>
          </div>
        </dl>
        {action}
      </div>
    </article>
  );
}
