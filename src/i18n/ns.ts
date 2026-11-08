import type { Locale } from "./locale";

/**
 * One namespace of texts, English and Portuguese side by side. The Portuguese must have exactly
 * the English keys and function signatures, so a missing translation does not compile.
 */
export function ns<T>(en: T, pt: NoInfer<T>): Record<Locale, T> {
  return { en, pt };
}
