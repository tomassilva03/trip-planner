/**
 * The trip as a spreadsheet: the day-by-day itinerary, the budget, and the flights and hotel.
 * Pure: it builds rows from the trip data the page already has, so it works offline too.
 */
import type { Budget, BudgetLine } from "./budget";
import { kmText } from "./format";
import { dayLegs, hotelPoint, isMapped, type Leg } from "./geo";
import { arrivalDate, beAtAirport, hhmm, legLabel, type FlightRow } from "./travel";
import {
  dayLabelLong,
  effectivePrice,
  mapsUrl,
  VOTE_TEXT,
  type Place,
  type Plan,
  type TripRow,
  type Votes,
} from "./trip";
import type { Cell, Row, Sheet } from "./xlsx";

export type SheetTrip = {
  trip: TripRow;
  days: string[];
  places: Place[];
  plan: Plan;
  votes: Votes;
  flights: FlightRow[];
};

const hotelMapsUrl = (t: TripRow) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [t.hotel_name, t.hotel_address].filter(Boolean).join(", "),
  )}`;

const flightText = (f: FlightRow) =>
  `${f.from_code} ${hhmm(f.depart_time)} to ${f.to_code} ${hhmm(f.arrive_time)}` +
  (f.arrive_day_offset ? ` (+${f.arrive_day_offset} day)` : "") +
  (f.airline ? `, ${f.airline}` : "") +
  (f.stops ? `, ${f.stops}` : ", direct");

/** How a stop is reached: the leg into it, as on the day map (straight-line distances). */
function gettingThere(p: Place, leg: Leg | undefined, fromHotel: boolean): string {
  if (p.off_map) return "Off the map: too far to draw";
  if (p.lat === null || p.lng === null) return "No fixed location";
  if (!leg) return "Start of the day";
  const from = fromHotel ? "from the hotel" : "from the previous stop";
  return leg.long ? `${kmText(leg.km)} ${from}, subway likely` : `${kmText(leg.km)} ${from}`;
}

export function itinerarySheet(d: SheetTrip): Sheet {
  const { trip: t, plan, votes } = d;
  const travelers = t.travelers;
  const byId = new Map(d.places.map((p) => [p.id, p]));
  const hotel = hotelPoint(t);
  const width = 7 + travelers.length;
  const row = (cells: Cell[]): Row => [...cells, ...Array(width - cells.length).fill(null)];

  const rows: Row[] = [];
  for (const day of d.days) {
    const label = dayLabelLong(day);
    const stops = (plan[day] ?? []).map((id) => byId.get(id)).filter((p): p is Place => !!p);
    const legs = dayLegs(hotel, stops);
    // Leg into each mapped stop, in order.
    const legFor = new Map<string, { leg: Leg; fromHotel: boolean }>();
    stops.filter(isMapped).forEach((p, i) => {
      const k = hotel ? i : i - 1;
      if (k >= 0 && legs[k]) legFor.set(p.id, { leg: legs[k], fromHotel: !!hotel && i === 0 });
    });

    // Flights that land today and go on to the hotel come first.
    const landing = d.flights.filter((f) => f.leg !== "return" && arrivalDate(f) === day);
    for (const f of landing) {
      rows.push(
        row([
          label,
          null,
          `${legLabel(f.leg)}: ${flightText(f)}`,
          "Flight",
          null,
          `Land ${hhmm(f.arrive_time)}, then to the hotel` +
            (t.hotel_check_in ? ` (check-in ${t.hotel_check_in})` : ""),
        ]),
      );
    }

    if (!stops.length) rows.push(row([label, null, "Nothing planned yet"]));
    stops.forEach((p, i) => {
      const price = effectivePrice(p);
      const into = legFor.get(p.id);
      rows.push([
        label,
        i + 1,
        p.name,
        p.category,
        price === null ? "Not checked" : price === 0 ? "Free" : { money: price, currency: "USD" },
        gettingThere(p, into?.leg, into?.fromHotel ?? false),
        p.cost_note ?? null,
        ...travelers.map((n) => {
          const v = votes[p.id]?.[n] ?? 0;
          return v ? VOTE_TEXT[v] : null;
        }),
        { link: mapsUrl(p, t.city), text: "Open" },
      ]);
    });

    // Flights that leave today from the hotel come last.
    const leaving = d.flights.filter((f) => f.leg !== "outbound" && f.flight_date === day);
    for (const f of leaving) {
      const be = beAtAirport(f);
      rows.push(
        row([
          label,
          null,
          `${legLabel(f.leg)}: ${flightText(f)}`,
          "Flight",
          null,
          `Be at ${f.from_code} by ${be.time}` +
            (t.hotel_check_out ? `; check-out ${t.hotel_check_out}` : ""),
        ]),
      );
    }
  }

  return {
    name: "Itinerary",
    columns: [
      { header: "Day", width: 14 },
      { header: "#", width: 4 },
      { header: "Place", width: 40 },
      { header: "Category", width: 18 },
      { header: "Price per person", width: 16 },
      { header: "Getting there", width: 40 },
      { header: "Price note", width: 40 },
      ...travelers.map((n) => ({ header: `${n}’s vote`, width: 12 })),
      { header: "Google Maps", width: 12 },
    ],
    rows,
  };
}

export function budgetSheet(t: TripRow, b: Budget): Sheet {
  const line = (l: BudgetLine): Row => [
    l.kind === "activity" ? "Activities on the plan" : "Fixed costs",
    l.day ? `${l.name} (${dayLabelLong(l.day)})` : l.name,
    { money: l.unit, currency: l.currency },
    Number(l.qty.toFixed(2)),
    { money: l.eur, currency: "EUR" },
    l.kind === "activity" ? "From the plan" : l.checked ? "Quoted" : "Estimate",
  ];
  const total = (label: string, eur: number, bold = false): Row => [
    null,
    bold ? { bold: label } : label,
    null,
    null,
    { money: eur, currency: "EUR", bold },
    null,
  ];
  return {
    name: "Budget",
    columns: [
      { header: "Part", width: 22 },
      { header: "Item", width: 46 },
      { header: "Price each", width: 13 },
      { header: "Qty", width: 7 },
      { header: "EUR", width: 13 },
      { header: "Price is", width: 14 },
    ],
    rows: [
      ...b.fixed.map(line),
      ...b.activities.map(line),
      ...b.unpriced.map((u): Row => [
        "Activities on the plan",
        `${u.name} (${dayLabelLong(u.day)})`,
        null,
        null,
        null,
        "No price yet, not in the total",
      ]),
      [],
      total("Subtotal", b.subtotal),
      total(`Buffer (${Number(t.buffer_pct)}%)`, b.buffer),
      total(`Total for ${b.travelers}`, b.total, true),
      total("Each", b.perPerson, true),
      [],
      [null, "USD to EUR", Number(t.usd_to_eur)],
      [null, "GBP to EUR", Number(t.gbp_to_eur)],
      [
        null,
        "Meals $ per person per day",
        { money: Number(t.food_usd_per_person_day), currency: "USD" },
      ],
      [null, "Rates are assumptions; check them before booking."],
    ],
  };
}

export function travelSheet(t: TripRow, flights: FlightRow[]): Sheet {
  const rows: Row[] = flights.map((f) => [
    legLabel(f.leg),
    dayLabelLong(f.flight_date),
    f.airline,
    f.flight_number,
    `${f.from_code}${f.from_name ? ` ${f.from_name}` : ""}`,
    hhmm(f.depart_time),
    `${f.to_code}${f.to_name ? ` ${f.to_name}` : ""}`,
    hhmm(f.arrive_time) + (f.arrive_day_offset ? ` (+${f.arrive_day_offset} day)` : ""),
    f.stops ?? "Direct",
    f.booking_ref,
    f.note,
  ]);
  if (!flights.length) rows.push(["No flights yet"]);
  if (t.flights) rows.push([], [{ bold: "Flight notes" }, t.flights]);
  rows.push(
    [],
    [{ bold: "Hotel" }, t.hotel_name ?? "Not set"],
    ["Address", t.hotel_address],
    ["Check-in", t.hotel_check_in],
    ["Check-out", t.hotel_check_out],
    ["Notes", t.hotel_notes],
  );
  if (t.hotel_name || t.hotel_address)
    rows.push(["Google Maps", { link: hotelMapsUrl(t), text: "Open the hotel" }]);
  return {
    name: "Flights and hotel",
    columns: [
      { header: "Flight", width: 16 },
      { header: "Date", width: 14 },
      { header: "Airline", width: 18 },
      { header: "Number", width: 10 },
      { header: "From", width: 18 },
      { header: "Departs", width: 9 },
      { header: "To", width: 18 },
      { header: "Arrives", width: 14 },
      { header: "Stops", width: 16 },
      { header: "Booking", width: 10 },
      { header: "Note", width: 30 },
    ],
    rows,
  };
}

export function tripSheets(d: SheetTrip, budget: Budget): Sheet[] {
  return [itinerarySheet(d), budgetSheet(d.trip, budget), travelSheet(d.trip, d.flights)];
}

/** "New York, Feb 2027" -> "trip-new-york-feb-2027.xlsx" */
export function sheetFileName(name: string): string {
  const slug = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `trip-${slug || "plan"}.xlsx`;
}
