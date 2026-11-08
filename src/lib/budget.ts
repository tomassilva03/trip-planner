/**
 * Budget logic (BRIEF.md section 5). Pure, shared by server and client.
 *
 *   rate(currency) = EUR:1, USD:trip.usd_to_eur, GBP:trip.gbp_to_eur
 *   fixed items    = sum(unit * qty * rate)   // "meals" item: food per person per day x person-days
 *   activities     = planned places: price = override ?? listed price
 *                    null -> "no price yet", excluded; else price * travellers * usd_to_eur
 *   subtotal = fixed + activities; buffer = subtotal * buffer_pct / 100
 *   total = subtotal + buffer; per person = total / travellers
 */
import type { Currency } from "./format";
import { effectivePrice, type Plan } from "./trip";

export type BudgetTrip = {
  usd_to_eur: number;
  gbp_to_eur: number;
  buffer_pct: number;
  food_usd_per_person_day: number;
  travelers: string[];
  start_date: string;
  end_date: string;
};

export type BudgetItemInput = {
  id?: string;
  name: string;
  currency: string;
  unit: number;
  qty: number;
  checked: boolean;
  kind: string;
  note?: string | null;
};

export type BudgetPlace = {
  id: string;
  name: string;
  cost_usd_pp: number | null;
  cost_override_usd_pp: number | null;
};

export type BudgetLine = {
  id?: string;
  name: string;
  currency: Currency;
  unit: number;
  qty: number;
  eur: number;
  checked: boolean;
  day?: string;
  kind: "fixed" | "meals" | "activity";
};

export type Budget = {
  fixed: BudgetLine[];
  activities: BudgetLine[];
  unpriced: { id: string; name: string; day: string }[];
  fixedTotal: number;
  activitiesTotal: number;
  subtotal: number;
  buffer: number;
  total: number;
  perPerson: number;
  travelers: number;
};

export function rate(trip: Pick<BudgetTrip, "usd_to_eur" | "gbp_to_eur">, currency: string) {
  if (currency === "USD") return Number(trip.usd_to_eur);
  if (currency === "GBP") return Number(trip.gbp_to_eur);
  return 1;
}

export function tripDayCount(start: string, end: string): number {
  const ms = Date.parse(end + "T00:00:00Z") - Date.parse(start + "T00:00:00Z");
  return Math.max(1, Math.round(ms / 86_400_000) + 1);
}

export function computeBudget(
  trip: BudgetTrip,
  items: BudgetItemInput[],
  places: BudgetPlace[],
  plan: Plan,
): Budget {
  const travelers = Math.max(1, trip.travelers.length);
  const usd = rate(trip, "USD");

  const fixed: BudgetLine[] = items.map((it) => {
    const meals = it.kind === "meals";
    const unit = meals ? Number(trip.food_usd_per_person_day) : Number(it.unit);
    const qty = meals ? travelers * tripDayCount(trip.start_date, trip.end_date) : Number(it.qty);
    const currency = (meals ? "USD" : it.currency) as Currency;
    return {
      id: it.id,
      // The meals line always states its real person-days, whatever the stored name says.
      name: meals
        ? `${it.name.replace(/\s*\(\d+(\.\d+)? person-days\)\s*$/, "")} (${qty} person-days)`
        : it.name,
      currency,
      unit,
      qty,
      eur: unit * qty * rate(trip, currency),
      checked: it.checked,
      kind: meals ? "meals" : "fixed",
    };
  });

  const byId = new Map(places.map((p) => [p.id, p]));
  const activities: BudgetLine[] = [];
  const unpriced: Budget["unpriced"] = [];
  for (const day of Object.keys(plan).sort()) {
    for (const id of plan[day]) {
      const p = byId.get(id);
      if (!p) continue;
      const price = effectivePrice(p);
      if (price === null) unpriced.push({ id, name: p.name, day });
      else if (price > 0)
        activities.push({
          id,
          name: p.name,
          currency: "USD",
          unit: price,
          qty: travelers,
          eur: price * travelers * usd,
          checked: false,
          day,
          kind: "activity",
        });
    }
  }

  const fixedTotal = fixed.reduce((a, x) => a + x.eur, 0);
  const activitiesTotal = activities.reduce((a, x) => a + x.eur, 0);
  const subtotal = fixedTotal + activitiesTotal;
  const buffer = (subtotal * Number(trip.buffer_pct)) / 100;
  const total = subtotal + buffer;
  return {
    fixed,
    activities,
    unpriced,
    fixedTotal,
    activitiesTotal,
    subtotal,
    buffer,
    total,
    perPerson: total / travelers,
    travelers,
  };
}
