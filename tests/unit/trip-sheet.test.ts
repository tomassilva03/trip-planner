import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { computeBudget } from "@/lib/budget";
import type { FlightRow } from "@/lib/travel";
import {
  budgetSheet,
  itinerarySheet,
  sheetFileName,
  travelSheet,
  tripSheets,
} from "@/lib/trip-sheet";
import type { Place, TripRow } from "@/lib/trip";
import { buildXlsx, colName } from "@/lib/xlsx";

const trip = {
  id: "t",
  name: "New York, Feb 2027",
  city: "New York",
  start_date: "2027-02-06",
  end_date: "2027-02-07",
  travelers: ["Tomás", "Inês"],
  hotel_name: "Hampton Inn",
  hotel_address: "150 W 48th St",
  hotel_lat: 40.7587,
  hotel_lng: -73.9825,
  hotel_check_in: "from 16:00",
  hotel_check_out: "until 11:00",
  hotel_notes: "King Room",
  flights: "1 free carry-on each",
  usd_to_eur: 0.9,
  gbp_to_eur: 1.19,
  buffer_pct: 10,
  food_usd_per_person_day: 70,
  timezone: "America/New_York",
  cover_place_id: null,
  created_at: "",
} as unknown as TripRow;

const place = (
  id: string,
  name: string,
  lat: number | null,
  lng: number | null,
  cost: number | null,
) =>
  ({
    id,
    name,
    category: "Views & landmarks",
    lat,
    lng,
    off_map: false,
    cost_usd_pp: cost,
    cost_override_usd_pp: null,
    cost_note: null,
  }) as unknown as Place;

const places = [
  place("tsq", "Times Square", 40.758, -73.9855, 0),
  place("tor", "Top of the Rock", 40.7593, -73.9794, 45),
  place("liberty", "Statue of Liberty", 40.6892, -74.0445, null),
];

const flight = (over: Partial<FlightRow>) =>
  ({
    id: "f",
    trip_id: "t",
    leg: "outbound",
    flight_date: "2027-02-06",
    airline: "TAP Air Portugal",
    flight_number: null,
    from_code: "OPO",
    from_name: "Porto",
    depart_time: "08:30:00",
    to_code: "EWR",
    to_name: "Newark",
    arrive_time: "15:40:00",
    arrive_day_offset: 0,
    stops: "1 stop, Lisbon",
    booking_ref: null,
    note: null,
    created_at: "",
    ...over,
  }) as FlightRow;

const flights = [
  flight({}),
  flight({
    id: "r",
    leg: "return",
    flight_date: "2027-02-07",
    from_code: "EWR",
    from_name: "Newark",
    depart_time: "23:05:00",
    to_code: "OPO",
    to_name: "Porto",
    arrive_time: "10:45:00",
    arrive_day_offset: 1,
    stops: null,
  }),
];

const data = {
  trip,
  days: ["2027-02-06", "2027-02-07"],
  places,
  plan: { "2027-02-06": ["tsq", "tor"], "2027-02-07": ["liberty"] },
  votes: { tsq: { Tomás: 1, Inês: 2 } },
  flights,
};

describe("trip spreadsheet", () => {
  it("lists each day: the landing first, the stops in order, the flight home last", () => {
    const s = itinerarySheet(data);
    expect(s.columns.map((c) => c.header)).toEqual([
      "Day",
      "#",
      "Place",
      "Category",
      "Price per person",
      "Getting there",
      "Price note",
      "Tomás’s vote",
      "Inês’s vote",
      "Google Maps",
    ]);
    const places = s.rows.map((r) => r[2]);
    expect(places).toEqual([
      "Flight out: OPO 08:30 to EWR 15:40, TAP Air Portugal, 1 stop, Lisbon",
      "Times Square",
      "Top of the Rock",
      "Statue of Liberty",
      "Flight home: EWR 23:05 to OPO 10:45 (+1 day), TAP Air Portugal, direct",
    ]);
    expect(s.rows[0][5]).toBe("Land 15:40, then to the hotel (check-in from 16:00)");
    // Times Square: free, from the hotel, both votes.
    expect(s.rows[1].slice(0, 9)).toEqual([
      "Sat 6 Feb",
      1,
      "Times Square",
      "Views & landmarks",
      "Free",
      "0.3 km from the hotel",
      null,
      "Yes",
      "Maybe",
    ]);
    expect(s.rows[2][4]).toEqual({ money: 45, currency: "USD" });
    expect(s.rows[2][5]).toBe("0.5 km from the previous stop");
    expect(s.rows[3][4]).toBe("Not checked");
    expect(s.rows[3][5]).toBe("9.3 km from the hotel, subway likely");
    expect(s.rows[4][5]).toBe("Be at EWR by 20:05; check-out until 11:00");
  });

  it("has the budget with its totals and the rates", () => {
    const b = computeBudget(trip, [], places, data.plan);
    const s = budgetSheet(trip, b);
    const labels = s.rows.map((r) => r[1]);
    expect(labels).toContain("Top of the Rock (Sat 6 Feb)");
    expect(labels).toContain("Statue of Liberty (Sun 7 Feb)");
    const total = s.rows.find((r) => JSON.stringify(r[1]) === '{"bold":"Total for 2"}')!;
    expect(total[4]).toEqual({ money: b.total, currency: "EUR", bold: true });
    expect(s.rows.find((r) => r[1] === "USD to EUR")![2]).toBe(0.9);
  });

  it("has the flights, the flight notes and the hotel", () => {
    const s = travelSheet(trip, flights);
    expect(s.rows[0].slice(0, 9)).toEqual([
      "Flight out",
      "Sat 6 Feb",
      "TAP Air Portugal",
      null,
      "OPO Porto",
      "08:30",
      "EWR Newark",
      "15:40",
      "1 stop, Lisbon",
    ]);
    expect(s.rows[1][7]).toBe("10:45 (+1 day)");
    expect(s.rows.some((r) => r[1] === "1 free carry-on each")).toBe(true);
    expect(s.rows.some((r) => r[0] === "Check-in" && r[1] === "from 16:00")).toBe(true);
  });

  it("writes a valid xlsx with the three tabs, frozen headers and links", () => {
    const b = computeBudget(trip, [], places, data.plan);
    const files = unzipSync(buildXlsx(tripSheets(data, b)));
    expect(Object.keys(files).sort()).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/workbook.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
      "xl/worksheets/sheet3.xml",
    ]);
    const wb = strFromU8(files["xl/workbook.xml"]);
    expect(wb).toContain('<sheet name="Itinerary"');
    expect(wb).toContain('<sheet name="Budget"');
    expect(wb).toContain('<sheet name="Flights and hotel"');
    const s1 = strFromU8(files["xl/worksheets/sheet1.xml"]);
    expect(s1).toContain('state="frozen"');
    expect(s1).toContain("Times Square");
    expect(s1).toContain("HYPERLINK(&quot;https://www.google.com/maps/");
    expect(s1).toContain("Tomás’s vote");
  });

  it("escapes text and names the file from the trip", () => {
    const files = unzipSync(
      buildXlsx([{ name: "A/B", columns: [{ header: "x", width: 5 }], rows: [['<b> & "q"']] }]),
    );
    expect(strFromU8(files["xl/worksheets/sheet1.xml"])).toContain("&lt;b&gt; &amp; &quot;q&quot;");
    expect(strFromU8(files["xl/workbook.xml"])).toContain('<sheet name="A B"');
    expect(colName(0)).toBe("A");
    expect(colName(26)).toBe("AA");
    expect(sheetFileName("New York, Feb 2027")).toBe("trip-new-york-feb-2027.xlsx");
    expect(sheetFileName("Açores à vela")).toBe("trip-acores-a-vela.xlsx");
  });
});
