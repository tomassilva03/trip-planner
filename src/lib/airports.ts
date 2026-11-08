import type { LatLng } from "./geo";

/**
 * Where the main airports are, to draw the leg between an airport and the hotel on the day
 * map. A code that is not listed still works everywhere else (cards, directions link); it
 * just has no line on the map. Add airports here as trips need them.
 */
export const AIRPORTS: Record<string, { name: string; at: LatLng }> = {
  // Portugal
  OPO: { name: "Porto Airport", at: [41.2481, -8.6814] },
  LIS: { name: "Lisbon Airport", at: [38.7742, -9.1342] },
  FAO: { name: "Faro Airport", at: [37.0144, -7.9659] },
  FNC: { name: "Madeira Airport", at: [32.6979, -16.7745] },
  PDL: { name: "Ponta Delgada Airport", at: [37.7412, -25.6979] },
  // Europe
  MAD: { name: "Madrid-Barajas Airport", at: [40.4936, -3.5668] },
  BCN: { name: "Barcelona-El Prat Airport", at: [41.2974, 2.0833] },
  LHR: { name: "London Heathrow", at: [51.47, -0.4543] },
  LGW: { name: "London Gatwick", at: [51.1537, -0.1821] },
  STN: { name: "London Stansted", at: [51.886, 0.2389] },
  CDG: { name: "Paris Charles de Gaulle", at: [49.0097, 2.5479] },
  ORY: { name: "Paris Orly", at: [48.7262, 2.3652] },
  AMS: { name: "Amsterdam Schiphol", at: [52.3105, 4.7683] },
  FRA: { name: "Frankfurt Airport", at: [50.0379, 8.5622] },
  MUC: { name: "Munich Airport", at: [48.3537, 11.775] },
  FCO: { name: "Rome Fiumicino", at: [41.8003, 12.2389] },
  MXP: { name: "Milan Malpensa", at: [45.6306, 8.7281] },
  ZRH: { name: "Zurich Airport", at: [47.4582, 8.5555] },
  DUB: { name: "Dublin Airport", at: [53.4264, -6.2499] },
  // North America
  EWR: { name: "Newark Liberty International", at: [40.6895, -74.1745] },
  JFK: { name: "John F. Kennedy International", at: [40.6413, -73.7781] },
  LGA: { name: "LaGuardia Airport", at: [40.7769, -73.874] },
  BOS: { name: "Boston Logan International", at: [42.3656, -71.0096] },
  IAD: { name: "Washington Dulles International", at: [38.9531, -77.4565] },
  DCA: { name: "Ronald Reagan Washington National", at: [38.8512, -77.0402] },
  ORD: { name: "Chicago O'Hare International", at: [41.9742, -87.9073] },
  MIA: { name: "Miami International", at: [25.7959, -80.287] },
  LAX: { name: "Los Angeles International", at: [33.9416, -118.4085] },
  SFO: { name: "San Francisco International", at: [37.6213, -122.379] },
  YYZ: { name: "Toronto Pearson International", at: [43.6777, -79.6248] },
};

export const airportOf = (code: string) => AIRPORTS[code.toUpperCase()] ?? null;
