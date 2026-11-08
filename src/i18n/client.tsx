"use client";
import { createContext, useContext, useMemo } from "react";
import type { Locale } from "./locale";
import { messages } from "./messages";

const LocaleContext = createContext<Locale>("en");

/** Puts the page's language in reach of every client component. */
export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

/** The current language and its texts. */
export function useI18n() {
  const locale = useContext(LocaleContext);
  return useMemo(() => ({ locale, t: messages(locale) }), [locale]);
}
