"use client";
import { airportOf } from "@/lib/airports";
import { beAtAirport, hhmm, transitUrl, type FlightRow, type Stage } from "@/lib/travel";
import { Icon } from "./icons";
import { useI18n } from "@/i18n/client";
import type { TripState } from "./use-trip-state";

/**
 * Getting between the airport and the hotel on a travel day: when, the directions, and the
 * checklist items for that part of the trip, tickable here too.
 */
export function TransferCard({
  state,
  flight: f,
  kind,
}: {
  state: TripState;
  flight: FlightRow;
  kind: "arrive" | "leave";
}) {
  const { data, actions } = state;
  const { t: msg } = useI18n();
  const tt = msg.trip;
  const t = data.trip;
  const code = kind === "arrive" ? f.to_code : f.from_code;
  const city = kind === "arrive" ? f.to_name : f.from_name;
  const airport = airportOf(code);
  const airportName = `${code} ${airport?.name ?? city ?? "airport"}`;
  const hotel = t.hotel_address ?? t.hotel_name ?? tt.theHotel;
  const hotelName = t.hotel_name ?? tt.theHotel;
  const be = beAtAirport(f);
  // The flight out lands into the "Arriving" list; the flight home leaves with "Going home".
  const stage: Stage | null =
    kind === "arrive" && f.leg === "outbound"
      ? "arrival"
      : kind === "leave" && f.leg === "return"
        ? "return"
        : null;
  const items = stage
    ? data.checklist.filter((i) => i.stage === stage).sort((a, b) => a.position - b.position)
    : [];
  const done = items.filter((i) => i.done).length;

  return (
    <section
      aria-label={kind === "arrive" ? tt.arrivingAt(code) : tt.goingTo(code)}
      className="rounded-[20px] border border-line bg-surface p-4 sm:p-5"
      data-testid="transfer"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink text-page">
          <Icon name="plane" size={20} className={kind === "arrive" ? "rotate-180" : ""} />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-[1.25rem] leading-tight">
            {kind === "arrive" ? tt.arrivingAt(code) : tt.goingTo(code)}
          </h3>
          <p className="mt-0.5 text-ink-2">
            {kind === "arrive"
              ? tt.lands(f.airline, hhmm(f.arrive_time), city, hotelName, t.hotel_check_in)
              : tt.leaves(
                  hhmm(f.depart_time),
                  f.to_name ?? f.to_code,
                  be.time,
                  be.hours,
                  t.hotel_check_out,
                )}
          </p>
          <a
            href={
              kind === "arrive" ? transitUrl(airportName, hotel) : transitUrl(hotel, airportName)
            }
            target="_blank"
            rel="noopener noreferrer"
            className="link mt-2 inline-flex items-center gap-1.5 text-sm"
          >
            <Icon name="pin" size={16} />
            {kind === "arrive" ? tt.directionsFrom(code) : tt.directionsTo(code)}
          </a>
        </div>
      </div>

      {items.length > 0 && (
        <div className="mt-3 border-t border-grid pt-2">
          <p className="py-1 text-sm text-ink-2">
            {tt.stageDone(tt.stage[stage!], done, items.length)}
          </p>
          <ul>
            {items.map((i) => (
              <li key={i.id}>
                <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
                  <input
                    type="checkbox"
                    checked={i.done}
                    onChange={() => actions.toggleCheck(i.id)}
                    disabled={!state.data.canEdit}
                    className="mt-0.5 h-5 w-5 shrink-0"
                  />
                  <span className={`text-[0.9375rem] ${i.done ? "text-muted line-through" : ""}`}>
                    {i.text}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
