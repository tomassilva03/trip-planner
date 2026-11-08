import { describe, expect, it } from "vitest";
import {
  assignPlace,
  dateRangeText,
  dayLabel,
  dayOf,
  moveInDay,
  passesFilter,
  removeFromDay,
  tripDays,
} from "@/lib/trip";

describe("days", () => {
  it("lists trip days with labels", () => {
    const days = tripDays("2027-02-06", "2027-02-13");
    expect(days).toHaveLength(8);
    expect(days.map((d) => dayLabel(d))).toEqual([
      "Sat 6",
      "Sun 7",
      "Mon 8",
      "Tue 9",
      "Wed 10",
      "Thu 11",
      "Fri 12",
      "Sat 13",
    ]);
    expect(dateRangeText("2027-02-06", "2027-02-13")).toBe("Sat 6 to Sat 13 Feb 2027");
    expect(dateRangeText("2027-01-30", "2027-02-02")).toBe("Sat 30 Jan to Tue 2 Feb 2027");
  });
});

describe("plan edits", () => {
  const plan = { "2027-02-06": ["a", "b", "c"], "2027-02-07": ["d"] };
  it("assigns, moves between days and toggles off", () => {
    const p1 = assignPlace(plan, "d", "2027-02-06");
    expect(p1["2027-02-06"]).toEqual(["a", "b", "c", "d"]);
    expect(p1["2027-02-07"]).toEqual([]);
    const p2 = assignPlace(p1, "d", "2027-02-06");
    expect(dayOf(p2, "d")).toBeNull();
  });
  it("reorders and removes", () => {
    expect(moveInDay(plan, "2027-02-06", 0, 2)["2027-02-06"]).toEqual(["b", "c", "a"]);
    expect(moveInDay(plan, "2027-02-06", 0, 5)).toBe(plan);
    expect(removeFromDay(plan, "2027-02-06", 1)["2027-02-06"]).toEqual(["a", "c"]);
  });
});

describe("filters", () => {
  const p = {
    id: "x",
    name: "Top of the Rock",
    description: "Deck",
    category: "Views & landmarks",
  };
  const base = {
    q: "",
    category: "all",
    status: "all" as const,
    onPlan: false,
    votes: undefined,
    travelers: ["Tomás", "Inês"],
  };
  it("filters by search, category and status", () => {
    expect(passesFilter(p, { ...base, q: "rock" })).toBe(true);
    expect(passesFilter(p, { ...base, q: "deck" })).toBe(true);
    expect(passesFilter(p, { ...base, q: "zoo" })).toBe(false);
    expect(passesFilter(p, { ...base, category: "Food" })).toBe(false);
    expect(passesFilter(p, { ...base, status: "on" })).toBe(false);
    expect(passesFilter(p, { ...base, status: "off" })).toBe(true);
  });
  it("uses both travellers' votes", () => {
    const yes = { Tomás: 1, Inês: 1 };
    const oneNo = { Tomás: 1, Inês: 3 };
    expect(passesFilter(p, { ...base, status: "yes", votes: yes })).toBe(true);
    expect(passesFilter(p, { ...base, status: "yes", votes: { Tomás: 1 } })).toBe(false);
    expect(passesFilter(p, { ...base, status: "hide", votes: oneNo })).toBe(false);
    expect(passesFilter(p, { ...base, status: "hide", votes: yes })).toBe(true);
  });
});
