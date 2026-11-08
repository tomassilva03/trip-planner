import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computeBudget, tripDayCount, type BudgetItemInput, type BudgetPlace } from "@/lib/budget";
import { eur, eurCents } from "@/lib/format";
import { assignPlace, planFromItems, tripDays, type Plan } from "@/lib/trip";

type SeedPlace = {
  slug: string;
  name: string;
  cost_usd_pp: number | null;
  planned: { date: string; position: number } | null;
};
const seed = JSON.parse(readFileSync("seed-ny-2027.json", "utf8"));

function seedBudget() {
  const t = seed.trip;
  const trip = {
    usd_to_eur: t.rates.usd_to_eur,
    gbp_to_eur: t.rates.gbp_to_eur,
    buffer_pct: t.buffer_pct,
    food_usd_per_person_day: t.food_usd_per_person_day,
    travelers: t.travelers,
    start_date: t.start_date,
    end_date: t.end_date,
  };
  const items: BudgetItemInput[] = seed.budget_items.map(
    (b: BudgetItemInput & { name: string }) => ({
      ...b,
      kind: /^meals\b/i.test(b.name) ? "meals" : "fixed",
    }),
  );
  const places: BudgetPlace[] = seed.places.map((p: SeedPlace) => ({
    id: p.slug,
    name: p.name,
    cost_usd_pp: p.cost_usd_pp,
    cost_override_usd_pp: null,
  }));
  const plan = planFromItems(
    tripDays(t.start_date, t.end_date),
    seed.places
      .filter((p: SeedPlace) => p.planned)
      .map((p: SeedPlace) => ({
        place_id: p.slug,
        day_date: p.planned!.date,
        position: p.planned!.position,
      })),
  );
  return { trip, items, places, plan };
}

describe("budget (BRIEF section 5 acceptance test)", () => {
  it("matches the unchanged seed: EUR 4,705.78 total, 2,352.89 each", () => {
    const { trip, items, places, plan } = seedBudget();
    const b = computeBudget(trip, items, places, plan);
    expect(b.total).toBeCloseTo(4705.78, 2);
    expect(eurCents(b.total)).toBe("€4,705.78");
    expect(eur(b.total)).toBe("€4,706");
    expect(eurCents(b.perPerson)).toBe("€2,352.89");
    expect(b.unpriced.map((u) => u.name)).toEqual([
      "TKTS Broadway tickets",
      "Hudson Yards and Edge",
      "Jazz bar in the West Village",
      "Brooklyn thrift and vintage",
      "Chinatown dumplings",
    ]);
  });

  it("breaks down into fixed costs, activities and a 10% buffer", () => {
    const { trip, items, places, plan } = seedBudget();
    const b = computeBudget(trip, items, places, plan);
    expect(b.fixedTotal).toBeCloseTo(3512.986, 3);
    expect(b.activitiesTotal).toBeCloseTo(765, 6);
    expect(b.buffer).toBeCloseTo(427.7986, 4);
    const meals = b.fixed.find((l) => l.kind === "meals")!;
    expect(meals.qty).toBe(16);
    expect(meals.unit).toBe(70);
    // 25 planned places, all priced ones above zero listed once
    expect(Object.values(plan).flat()).toHaveLength(25);
    expect(b.activities.map((a) => a.name)).toEqual([
      "Top of the Rock",
      "Statue of Liberty and Ellis Island ferry",
      "Hunter Mountain ski day",
      "MoMA",
      "Broadway show",
      "Summit One Vanderbilt",
    ]);
  });

  it("uses the couple's own price over the listed one", () => {
    const { trip, items, places, plan } = seedBudget();
    const base = computeBudget(trip, items, places, plan).total;
    const tkts = places.find((p) => p.id === "tkts")!;
    tkts.cost_override_usd_pp = 50; // 50 x 2 x 0.9 x 1.1 = 99
    const b = computeBudget(trip, items, places, plan);
    expect(b.total - base).toBeCloseTo(99, 6);
    expect(b.unpriced).toHaveLength(4);
    tkts.cost_override_usd_pp = 0; // free: not listed, not unpriced
    const free = computeBudget(trip, items, places, plan);
    expect(free.total).toBeCloseTo(base, 6);
    expect(free.unpriced).toHaveLength(4);
  });

  it("follows the rates, meals per day and the plan", () => {
    const { trip, items, places, plan } = seedBudget();
    const base = computeBudget(trip, items, places, plan);
    const food = computeBudget({ ...trip, food_usd_per_person_day: 80 }, items, places, plan);
    expect(food.total - base.total).toBeCloseTo(10 * 16 * 0.9 * 1.1, 6);
    const gbp = computeBudget({ ...trip, gbp_to_eur: 1.2 }, items, places, plan);
    expect(gbp.total - base.total).toBeCloseTo(50 * 0.01 * 1.1, 6);
    const added: Plan = assignPlace(plan, "knicks", "2027-02-09");
    places.push({ id: "knicks", name: "Knicks", cost_usd_pp: 250, cost_override_usd_pp: null });
    const knicks = computeBudget(trip, items, places, added);
    expect(knicks.total - base.total).toBeCloseTo(250 * 2 * 0.9 * 1.1, 6);
  });

  it("counts trip days inclusive", () => {
    expect(tripDayCount("2027-02-06", "2027-02-13")).toBe(8);
    expect(tripDayCount("2027-02-06", "2027-02-06")).toBe(1);
  });
});

describe("meals line", () => {
  it("names its real person-days", () => {
    const trip = {
      usd_to_eur: 0.9,
      gbp_to_eur: 1.19,
      buffer_pct: 0,
      food_usd_per_person_day: 50,
      travelers: ["A", "B", "C"],
      start_date: "2027-05-01",
      end_date: "2027-05-02",
    };
    const meals = {
      name: "Meals, per person per day (16 person-days)",
      currency: "USD",
      unit: 0,
      qty: 0,
      checked: false,
      kind: "meals",
    };
    const b = computeBudget(trip, [meals], [], {});
    expect(b.fixed[0].name).toBe("Meals, per person per day (6 person-days)");
    expect(b.fixed[0].eur).toBeCloseTo(50 * 6 * 0.9, 6);
  });
});
