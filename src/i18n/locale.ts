/** The app's languages. English is the default; Portuguese is European Portuguese. */
export type Locale = "en" | "pt";
export const LOCALES: Locale[] = ["en", "pt"];
export const LOCALE_COOKIE = "lang";
/** BCP 47 tags for Intl and <html lang>. */
export const LOCALE_TAG: Record<Locale, string> = { en: "en-GB", pt: "pt-PT" };
export const LOCALE_NAME: Record<Locale, string> = { en: "English", pt: "Português" };

export const isLocale = (v: unknown): v is Locale => v === "en" || v === "pt";

/** The chosen language (cookie) wins; else the browser's language; else English. */
export function pickLocale(cookie?: string | null, acceptLanguage?: string | null): Locale {
  if (isLocale(cookie)) return cookie;
  const first = (acceptLanguage ?? "")
    .split(",")
    .map((p) => p.trim().split(";")[0].toLowerCase())
    .find((p) => p.startsWith("pt") || p.startsWith("en"));
  return first?.startsWith("pt") ? "pt" : "en";
}
