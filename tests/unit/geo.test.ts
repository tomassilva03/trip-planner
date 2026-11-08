import { describe, expect, it } from "vitest";
import { dayLegs, dayWarnings, googleDayUrl, haversineKm, LONG_LEG_KM } from "@/lib/geo";

const hotel: [number, number] = [40.7587, -73.9825];
const p = (id: string, lat: number | null, lng: number | null, off_map = false) => ({
  id,
  name: id,
  lat,
  lng,
  off_map,
});

describe("geo", () => {
  it("measures straight-line distance", () => {
    // Hotel to Top of the Rock is a few hundred metres.
    expect(haversineKm(hotel, [40.7593, -73.9794])).toBeCloseTo(0.27, 1);
  });

  it("builds legs from the hotel through mapped stops only", () => {
    const legs = dayLegs(hotel, [
      p("tor", 40.7593, -73.9794),
      p("ski", null, null, true),
      p("pizza", null, null),
      p("bat", 40.7033, -74.017),
    ]);
    expect(legs).toHaveLength(2);
    expect(legs[0].long).toBe(false);
    expect(legs[1].km).toBeGreaterThan(LONG_LEG_KM);
    expect(legs[1].long).toBe(true);
    expect(dayLegs(null, [p("a", 40.75, -73.98)])).toEqual([]);
  });

  it("links the day in Google Maps, transit when a leg is long", () => {
    const trip = {
      hotel_address: "150 W 48th St, New York, NY 10017",
      hotel_lat: hotel[0],
      hotel_lng: hotel[1],
      city: "New York",
    };
    const short = [p("Top of the Rock", 40.7593, -73.9794), p("MoMA", 40.7614, -73.9776)];
    const url = new URL(googleDayUrl(trip, short, dayLegs(hotel, short))!);
    expect(url.searchParams.get("travelmode")).toBe("walking");
    expect(url.searchParams.get("origin")).toBe(trip.hotel_address);
    expect(url.searchParams.get("destination")).toBe("MoMA New York");
    expect(url.searchParams.get("waypoints")).toBe("Top of the Rock New York");
    const far = [...short, p("Battery", 40.7033, -74.017)];
    const farUrl = new URL(googleDayUrl(trip, far, dayLegs(hotel, far))!);
    expect(farUrl.searchParams.get("travelmode")).toBe("transit");
    expect(googleDayUrl(trip, [p("ski", null, null, true)], [])).toBeNull();
  });

  it("warns about an event on the ski day", () => {
    const knicks = {
      name: "Knicks vs Charlotte Hornets",
      fixed_date: "2027-02-09",
      off_map: false,
    };
    const ski = { name: "Hunter Mountain ski day", fixed_date: null, off_map: true };
    const w = dayWarnings([ski, knicks], ["Wed 10 Feb"]);
    expect(w).toHaveLength(1);
    expect(w[0]).toContain(
      "Knicks vs Charlotte Hornets is on the same day as Hunter Mountain ski day",
    );
    expect(w[0]).toContain("Wed 10 Feb");
    expect(dayWarnings([ski])).toEqual([]);
    expect(dayWarnings([knicks])).toEqual([]);
  });
});
