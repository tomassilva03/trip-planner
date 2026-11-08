"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { useI18n } from "@/i18n/client";
import { LOCALE_COOKIE, LOCALE_NAME, LOCALES, type Locale } from "@/i18n/locale";

/** Keeps the language on this device for a year. */
function saveLocale(l: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * EN | PT. The choice is kept on this device for a year (a cookie, so the server renders the
 * pages in it), then the page is redrawn in the new language.
 */
export function LanguageSwitch({ glass = false }: { glass?: boolean }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();

  const choose = (l: Locale) => {
    if (l === locale) return;
    saveLocale(l);
    start(() => router.refresh());
  };

  return (
    <div
      role="group"
      aria-label={t.app.language}
      className={`inline-flex rounded-[12px] p-1 ${
        glass ? "border border-white/30 bg-black/50 backdrop-blur" : "bg-raised"
      } ${pending ? "opacity-70" : ""}`}
    >
      {LOCALES.map((l) => {
        const on = l === locale;
        return (
          <button
            key={l}
            type="button"
            lang={l === "pt" ? "pt-PT" : "en-GB"}
            aria-pressed={on}
            onClick={() => choose(l)}
            className={`h-9 min-w-11 rounded-[9px] px-2.5 text-sm font-medium transition-colors ${
              on
                ? glass
                  ? "bg-white text-[#1d2125]"
                  : "bg-ink text-page"
                : glass
                  ? "text-white hover:bg-white/15"
                  : "text-ink-2 hover:text-ink"
            }`}
          >
            {l.toUpperCase()}
            <span className="sr-only"> {LOCALE_NAME[l]}</span>
          </button>
        );
      })}
    </div>
  );
}
