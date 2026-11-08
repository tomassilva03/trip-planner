import type { Locale } from "./locale";
import { app } from "./messages/app";
import { settings } from "./messages/settings";
import { trip } from "./messages/trip";

const all = { app, settings, trip };
type All = typeof all;
export type Messages = { [K in keyof All]: All[K]["en"] };

const cache = new Map<Locale, Messages>();

/** Every text in one language: t.app.signIn, t.settings.saveSettings(...) */
export function messages(locale: Locale): Messages {
  let m = cache.get(locale);
  if (!m) {
    m = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v[locale]])) as Messages;
    cache.set(locale, m);
  }
  return m;
}
