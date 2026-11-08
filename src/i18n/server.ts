import "server-only";
import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, pickLocale, type Locale } from "./locale";
import { messages } from "./messages";

/** The language for this request: the device's choice, else the browser's language. */
export async function getLocale(): Promise<Locale> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  return pickLocale(c.get(LOCALE_COOKIE)?.value, h.get("accept-language"));
}

export async function getI18n() {
  const locale = await getLocale();
  return { locale, t: messages(locale) };
}
