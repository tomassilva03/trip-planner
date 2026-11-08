import { describe, expect, it } from "vitest";
import type { Place } from "@/lib/trip";
import { airportOf } from "@/lib/airports";
import {
  arrivalDate,
  beAtAirport,
  dayTransfers,
  transitUrl,
  checklistProgress,
  coverPlace,
  daysBetween,
  hhmm,
  momentText,
  nextFlight,
  sortFlights,
  todayIn,
  tripMoment,
} from "@/lib/travel";

const out = { flight_date: "2027-02-06", depart_time: "08:30:00", id: "out" };
const home = { flight_date: "2027-02-13", depart_time: "23:05:00", id: "home" };

describe("flights", () => {
  it("sorts by date then departure time", () => {
    const early = { ...home, depart_time: "07:00:00", id: "early" };
    expect(sortFlights([home, out, early]).map((f) => f.id)).toEqual(["out", "early", "home"]);
  });

  it("finds the next flight from today", () => {
    expect(nextFlight([home, out], "2026-11-08")?.id).toBe("out");
    expect(nextFlight([home, out], "2027-02-06")?.id).toBe("out");
    expect(nextFlight([home, out], "2027-02-07")?.id).toBe("home");
    expect(nextFlight([home, out], "2027-02-14")).toBeNull();
  });

  it("shortens times", () => expect(hhmm("08:30:00")).toBe("08:30"));
});

describe("trip moment", () => {
  it("counts down, then counts the days of the trip", () => {
    expect(daysBetween("2026-11-08", "2027-02-06")).toBe(90);
    expect(momentText(tripMoment("2027-02-06", "2027-02-13", "2026-11-08"))).toBe("In 90 days");
    expect(momentText(tripMoment("2027-02-06", "2027-02-13", "2027-02-05"))).toBe("Tomorrow");
    expect(momentText(tripMoment("2027-02-06", "2027-02-13", "2027-02-06"))).toBe("Day 1 of 8");
    expect(momentText(tripMoment("2027-02-06", "2027-02-13", "2027-02-13"))).toBe("Day 8 of 8");
    expect(momentText(tripMoment("2027-02-06", "2027-02-13", "2027-02-14"))).toBe("Trip over");
  });

  it("reads today in the trip's time zone", () => {
    // 02:00 UTC on 9 Feb is still 8 Feb in New York.
    const now = new Date("2027-02-09T02:00:00Z");
    expect(todayIn("America/New_York", now)).toBe("2027-02-08");
    expect(todayIn("Europe/Lisbon", now)).toBe("2027-02-09");
  });
});

describe("cover and checklist", () => {
  const p = (id: string, category: string, photo: boolean) =>
    ({ id, category, photo_url: photo ? `https://x/${id}.jpg` : null }) as Place;
  const places = [
    p("food", "Food", true),
    p("park", "Parks & walks", true),
    p("view", "Views & landmarks", true),
  ];

  it("uses the chosen cover, else the first landmark with a photo", () => {
    expect(coverPlace({ cover_place_id: "park" }, places)?.id).toBe("park");
    expect(coverPlace({ cover_place_id: null }, places)?.id).toBe("view");
    expect(coverPlace({ cover_place_id: null }, [places[0]])?.id).toBe("food");
    expect(coverPlace({ cover_place_id: null }, [p("x", "Food", false)])).toBeNull();
  });

  it("counts what is done per stage, in stage order", () => {
    const progress = checklistProgress([
      { stage: "arrival", done: true },
      { stage: "before", done: true },
      { stage: "before", done: false },
    ]);
    expect(progress.map((s) => [s.id, s.done, s.total])).toEqual([
      ["before", 1, 2],
      ["outbound", 0, 0],
      ["arrival", 1, 1],
      ["return", 0, 0],
    ]);
  });
});

describe("airport transfers", () => {
  const outbound = { id: "out", leg: "outbound", flight_date: "2027-02-06", arrive_day_offset: 0 };
  const home = { id: "home", leg: "return", flight_date: "2027-02-13", arrive_day_offset: 1 };
  const trip = { id: "trip", leg: "other", flight_date: "2027-02-09", arrive_day_offset: 0 };

  it("knows the day a flight lands", () => {
    expect(arrivalDate(home)).toBe("2027-02-14");
    expect(arrivalDate({ flight_date: "2027-12-31", arrive_day_offset: 1 })).toBe("2028-01-01");
  });

  it("goes airport to hotel when the flight out lands, hotel to airport for the flight home", () => {
    const f = [outbound, home, trip];
    const ids = (d: string) => {
      const t = dayTransfers(f, d);
      return [t.arrive.map((x) => x.id), t.leave.map((x) => x.id)];
    };
    expect(ids("2027-02-06")).toEqual([["out"], []]);
    expect(ids("2027-02-13")).toEqual([[], ["home"]]);
    // The flight home lands at home, not at the hotel.
    expect(ids("2027-02-14")).toEqual([[], []]);
    // A flight during the trip needs both.
    expect(ids("2027-02-09")).toEqual([["trip"], ["trip"]]);
  });

  it("says when to be at the airport", () => {
    expect(beAtAirport({ leg: "return", depart_time: "23:05:00" })).toEqual({
      time: "20:05",
      hours: 3,
    });
    expect(beAtAirport({ leg: "other", depart_time: "09:15" })).toEqual({
      time: "07:15",
      hours: 2,
    });
    expect(beAtAirport({ leg: "return", depart_time: "01:30" }).time).toBe("22:30");
  });

  it("links to public transport directions and knows the main airports", () => {
    expect(transitUrl("EWR Newark", "150 W 48th St")).toBe(
      "https://www.google.com/maps/dir/?api=1&origin=EWR+Newark&destination=150+W+48th+St&travelmode=transit",
    );
    expect(airportOf("ewr")?.name).toBe("Newark Liberty International");
    expect(airportOf("XYZ")).toBeNull();
  });
});
