/**
 * Today's ECB exchange rates for the budget, proxied so the browser never talks to a third
 * party directly. Kept for 6 hours: the ECB publishes once each working day.
 * GET /api/rates  ->  { usd_to_eur, gbp_to_eur, date }  or  { error } with status 502
 */
import { NextResponse } from "next/server";
import { ECB_RATES_URL, ratesFromEcb } from "@/lib/rates";

const UNAVAILABLE = "Today's rates are unavailable. Type the rates in instead.";

export async function GET() {
  try {
    const res = await fetch(ECB_RATES_URL, {
      headers: { "User-Agent": "trip-planner/1.0 (private trip planner)" },
      next: { revalidate: 21_600 },
      signal: AbortSignal.timeout(8000),
    });
    const rates = res.ok ? ratesFromEcb(await res.json()) : null;
    if (!rates) return NextResponse.json({ error: UNAVAILABLE }, { status: 502 });
    return NextResponse.json(rates);
  } catch {
    return NextResponse.json({ error: UNAVAILABLE }, { status: 502 });
  }
}
