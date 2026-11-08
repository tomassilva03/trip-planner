/** Number and money formatting. en-GB grouping, euros as the main currency. */

export const CURRENCY_SYMBOL = { EUR: "€", USD: "$", GBP: "£" } as const;
export type Currency = keyof typeof CURRENCY_SYMBOL;

/** Whole euros, e.g. €4,706. */
export function eur(n: number): string {
  return "€" + Math.round(n).toLocaleString("en-GB");
}

/** Euros with cents, e.g. €2,352.89. */
export function eurCents(n: number): string {
  return "€" + n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Up to two decimals, e.g. $40.27 or $45. */
export function money(n: number, currency: Currency = "USD"): string {
  return (
    CURRENCY_SYMBOL[currency] +
    (Math.round(n * 100) / 100).toLocaleString("en-GB", { maximumFractionDigits: 2 })
  );
}

export const usd = (n: number) => money(n, "USD");

export function kmText(km: number): string {
  return km < 0.05 ? "<0.1 km" : km.toFixed(1) + " km";
}

/** Price text for a place card. */
export function priceText(price: number | null): string {
  if (price === null) return "Price not checked";
  if (price === 0) return "Free";
  return usd(price) + " per person";
}
