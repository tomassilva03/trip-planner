import { z } from "zod";
import { LOCALE_TAG, type Locale } from "@/i18n/locale";

/**
 * Today's exchange rates from the European Central Bank, through Frankfurter (free, no key).
 * The ECB publishes euro reference rates each working day, around 16:00 CET.
 */
export const ECB_RATES_URL = "https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,GBP";

export type Rates = { usd_to_eur: number; gbp_to_eur: number; date: string };

const EcbResponse = z.object({
  base: z.literal("EUR"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rates: z.object({
    USD: z.number().finite().positive(),
    GBP: z.number().finite().positive(),
  }),
});

/** 1 / rate, to 4 decimals: the ECB gives dollars per euro, the budget needs euros per dollar. */
const invert = (r: number) => Math.round((1 / r) * 10_000) / 10_000;

/** Turns the ECB response into the trip's rates, or null if it is not what we expect. */
export function ratesFromEcb(json: unknown): Rates | null {
  const p = EcbResponse.safeParse(json);
  if (!p.success) return null;
  const rates = {
    usd_to_eur: invert(p.data.rates.USD),
    gbp_to_eur: invert(p.data.rates.GBP),
    date: p.data.date,
  };
  // Same bounds as the trip settings accept.
  const ok = (v: number) => v > 0 && v <= 10;
  return ok(rates.usd_to_eur) && ok(rates.gbp_to_eur) ? rates : null;
}

/** "6 Nov 2026" (Portuguese: "6/11/2026" style per pt-PT) for the note under the rate fields. */
export function rateDateText(iso: string, locale: Locale = "en"): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(LOCALE_TAG[locale], {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
