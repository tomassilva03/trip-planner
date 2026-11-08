/**
 * The trip as a spreadsheet: the day-by-day itinerary, the budget, and the flights and hotel.
 * Pure: it builds rows from the trip data the page already has, so it works offline too.
 */
import type { Budget, BudgetLine } from "./budget";
import { kmText } from "./format";
import { dayLegs, hotelPoint, isMapped, type Leg } from "./geo";
import { arrivalDate, beAtAirport, hhmm, type FlightRow } from "./travel";
import { categoryName } from "@/i18n/categories";
import type { Locale } from "@/i18n/locale";
import { messages } from "@/i18n/messages";
import {
  dayLabelLong,
  effectivePrice,
  mapsUrl,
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

/** The texts for one language: the sheet's own, flight names and votes. */
const texts = (locale: Locale) => {
  const m = messages(locale);
  return { s: m.sheet, leg: (l: string) => m.trip.leg[l] ?? m.trip.flight, vote: m.places.vote };
};
type Texts = ReturnType<typeof texts>;

const flightText = (f: FlightRow, x: Texts) =>
  x.s.flightText(
    f.from_code,
    hhmm(f.depart_time),
    f.to_code,
    hhmm(f.arrive_time),
    f.arrive_day_offset,
    f.airline,
    f.stops,
  );

/** How a stop is reached: the leg into it, as on the day map (straight-line distances). */
function gettingThere(
  p: Place,
  leg: Leg | undefined,
  fromHotel: boolean,
  x: Texts,
  locale: Locale,
): string {
  if (p.off_map) return x.s.offMap;
  if (p.lat === null || p.lng === null) return x.s.noLocation;
  if (!leg) return x.s.startOfDay;
  const from = fromHotel ? x.s.fromHotel : x.s.fromPrevious;
  const km = `${kmText(leg.km, locale)} ${from}`;
  return leg.long ? km + x.s.subwayLikely : km;
}

export function itinerarySheet(d: SheetTrip, locale: Locale = "en"): Sheet {
  const x = texts(locale);
  const { trip: t, plan, votes } = d;
  const travelers = t.travelers;
  const byId = new Map(d.places.map((p) => [p.id, p]));
  const hotel = hotelPoint(t);
  const width = 7 + travelers.length;
  const row = (cells: Cell[]): Row => [...cells, ...Array(width - cells.length).fill(null)];

  const rows: Row[] = [];
  for (const day of d.days) {
    const label = dayLabelLong(day, locale);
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
          `${x.leg(f.leg)}: ${flightText(f, x)}`,
          x.s.flight,
          null,
          x.s.land(hhmm(f.arrive_time), t.hotel_check_in),
        ]),
      );
    }

    if (!stops.length) rows.push(row([label, null, x.s.nothingPlanned]));
    stops.forEach((p, i) => {
      const price = effectivePrice(p);
      const into = legFor.get(p.id);
      rows.push([
        label,
        i + 1,
        p.name,
        categoryName(p.category, locale),
        price === null
          ? x.s.notChecked
          : price === 0
            ? x.s.free
            : { money: price, currency: "USD" },
        gettingThere(p, into?.leg, into?.fromHotel ?? false, x, locale),
        p.cost_note ?? null,
        ...travelers.map((n) => {
          const v = votes[p.id]?.[n] ?? 0;
          return v ? x.vote[v] : null;
        }),
        { link: mapsUrl(p, t.city), text: x.s.open },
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
          `${x.leg(f.leg)}: ${flightText(f, x)}`,
          x.s.flight,
          null,
          x.s.beAt(f.from_code, be.time, t.hotel_check_out),
        ]),
      );
    }
  }

  return {
    name: x.s.itinerary,
    columns: [
      { header: x.s.day, width: 14 },
      { header: "#", width: 4 },
      { header: x.s.place, width: 40 },
      { header: x.s.category, width: 20 },
      { header: x.s.pricePP, width: 16 },
      { header: x.s.gettingThere, width: 40 },
      { header: x.s.priceNote, width: 40 },
      ...travelers.map((n) => ({ header: x.s.vote(n), width: 14 })),
      { header: x.s.googleMaps, width: 12 },
    ],
    rows,
  };
}

export function budgetSheet(t: TripRow, b: Budget, locale: Locale = "en"): Sheet {
  const { s: m } = texts(locale);
  const line = (l: BudgetLine): Row => [
    l.kind === "activity" ? m.activities : m.fixedCosts,
    l.day ? `${l.name} (${dayLabelLong(l.day, locale)})` : l.name,
    { money: l.unit, currency: l.currency },
    Number(l.qty.toFixed(2)),
    { money: l.eur, currency: "EUR" },
    l.kind === "activity" ? m.fromPlan : l.checked ? m.quoted : m.estimate,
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
    name: m.budget,
    columns: [
      { header: m.part, width: 22 },
      { header: m.item, width: 46 },
      { header: m.priceEach, width: 14 },
      { header: m.qty, width: 7 },
      { header: m.eur, width: 13 },
      { header: m.priceIs, width: 16 },
    ],
    rows: [
      ...b.fixed.map(line),
      ...b.activities.map(line),
      ...b.unpriced.map((u): Row => [
        m.activities,
        `${u.name} (${dayLabelLong(u.day, locale)})`,
        null,
        null,
        null,
        m.noPrice,
      ]),
      [],
      total(m.subtotal, b.subtotal),
      total(m.buffer(Number(t.buffer_pct)), b.buffer),
      total(m.totalFor(b.travelers), b.total, true),
      total(m.each, b.perPerson, true),
      [],
      [null, m.usdToEur, Number(t.usd_to_eur)],
      [null, m.gbpToEur, Number(t.gbp_to_eur)],
      [null, m.meals, { money: Number(t.food_usd_per_person_day), currency: "USD" }],
      [null, m.ratesNote],
    ],
  };
}

export function travelSheet(t: TripRow, flights: FlightRow[], locale: Locale = "en"): Sheet {
  const x = texts(locale);
  const m = x.s;
  const rows: Row[] = flights.map((f) => [
    x.leg(f.leg),
    dayLabelLong(f.flight_date, locale),
    f.airline,
    f.flight_number,
    `${f.from_code}${f.from_name ? ` ${f.from_name}` : ""}`,
    hhmm(f.depart_time),
    `${f.to_code}${f.to_name ? ` ${f.to_name}` : ""}`,
    hhmm(f.arrive_time) + (f.arrive_day_offset ? m.plusDay(f.arrive_day_offset) : ""),
    f.stops ?? m.direct,
    f.booking_ref,
    f.note,
  ]);
  if (!flights.length) rows.push([m.noFlights]);
  if (t.flights) rows.push([], [{ bold: m.flightNotes }, t.flights]);
  rows.push(
    [],
    [{ bold: m.hotel }, t.hotel_name ?? m.notSet],
    [m.address, t.hotel_address],
    [m.checkIn, t.hotel_check_in],
    [m.checkOut, t.hotel_check_out],
    [m.notes, t.hotel_notes],
  );
  if (t.hotel_name || t.hotel_address)
    rows.push([m.googleMaps, { link: hotelMapsUrl(t), text: m.openHotel }]);
  return {
    name: m.travel,
    columns: [
      { header: m.flight, width: 18 },
      { header: m.date, width: 14 },
      { header: m.airline, width: 18 },
      { header: m.number, width: 10 },
      { header: m.from, width: 18 },
      { header: m.departs, width: 9 },
      { header: m.to, width: 18 },
      { header: m.arrives, width: 14 },
      { header: m.stops, width: 16 },
      { header: m.booking, width: 10 },
      { header: m.note, width: 30 },
    ],
    rows,
  };
}

export function tripSheets(d: SheetTrip, budget: Budget, locale: Locale = "en"): Sheet[] {
  return [
    itinerarySheet(d, locale),
    budgetSheet(d.trip, budget, locale),
    travelSheet(d.trip, d.flights, locale),
  ];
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
