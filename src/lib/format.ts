/** Number and money formatting: en-GB (€4,706) or pt-PT (4706 €). Euros are the main currency. */
import { LOCALE_TAG, type Locale } from "@/i18n/locale";

export const CURRENCY_SYMBOL = { EUR: "€", USD: "$", GBP: "£" } as const;
export type Currency = keyof typeof CURRENCY_SYMBOL;

const num = (n: number, locale: Locale, opts?: Intl.NumberFormatOptions) =>
  n.toLocaleString(LOCALE_TAG[locale], opts);

/** The symbol before the number in English, after it in Portuguese. */
const withSymbol = (text: string, currency: Currency, locale: Locale) =>
  locale === "pt" ? `${text} ${CURRENCY_SYMBOL[currency]}` : CURRENCY_SYMBOL[currency] + text;

/** Whole euros, e.g. €4,706 or 4706 €. */
export function eur(n: number, locale: Locale = "en"): string {
  return withSymbol(num(Math.round(n), locale), "EUR", locale);
}

/** Euros with cents, e.g. €2,352.89 or 2352,89 €. */
export function eurCents(n: number, locale: Locale = "en"): string {
  return withSymbol(
    num(n, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    "EUR",
    locale,
  );
}

/** Up to two decimals, e.g. $40.27 or $45 (40,27 $ in Portuguese). */
export function money(n: number, currency: Currency = "USD", locale: Locale = "en"): string {
  return withSymbol(
    num(Math.round(n * 100) / 100, locale, { maximumFractionDigits: 2 }),
    currency,
    locale,
  );
}

export const usd = (n: number, locale: Locale = "en") => money(n, "USD", locale);

export function kmText(km: number, locale: Locale = "en"): string {
  const one = (n: number) => num(n, locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return km < 0.05 ? `<${one(0.1)} km` : `${one(km)} km`;
}

/** Price text for a place card. */
export function priceText(price: number | null, locale: Locale = "en"): string {
  if (locale === "pt") {
    if (price === null) return "Preço por confirmar";
    if (price === 0) return "Grátis";
    return usd(price, locale) + " por pessoa";
  }
  if (price === null) return "Price not checked";
  if (price === 0) return "Free";
  return usd(price) + " per person";
}
