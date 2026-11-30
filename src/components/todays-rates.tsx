"use client";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/client";
import { rateDateText, type Rates } from "@/lib/rates";

export type RatesState =
  | { kind: "off" }
  | { kind: "loading" }
  | { kind: "ok"; rates: Rates }
  | { kind: "error"; offline: boolean };

/** Today's ECB rates, fetched once when the page opens (nothing is fetched when off). */
export function useTodaysRates(enabled = true): RatesState {
  const [state, setState] = useState<RatesState>(() =>
    enabled ? { kind: "loading" } : { kind: "off" },
  );
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    (async () => {
      try {
        const res = await fetch("/api/rates", { cache: "no-store" });
        const j = (await res.json()) as Partial<Rates>;
        if (!live) return;
        const ok =
          res.ok &&
          typeof j.usd_to_eur === "number" &&
          typeof j.gbp_to_eur === "number" &&
          typeof j.date === "string";
        setState(ok ? { kind: "ok", rates: j as Rates } : { kind: "error", offline: false });
      } catch {
        if (live) setState({ kind: "error", offline: true });
      }
    })();
    return () => {
      live = false;
    };
  }, [enabled]);
  return state;
}

/** One line under the rate fields: which ECB rates were used, or why there are none. */
export function RatesStatus({ state, after }: { state: RatesState; after?: string }) {
  const { locale, t } = useI18n();
  const ts = t.settings;
  if (state.kind === "off") return null;
  const n = (v: number) =>
    v.toLocaleString(locale === "pt" ? "pt-PT" : "en-GB", { maximumFractionDigits: 4 });
  const text =
    state.kind === "loading"
      ? ts.gettingRates
      : state.kind === "ok"
        ? ts.ecbRates(
            rateDateText(state.rates.date, locale),
            n(state.rates.usd_to_eur),
            n(state.rates.gbp_to_eur),
          ) + (after ? ` ${after}` : "")
        : state.offline
          ? ts.ratesCheckConnection
          : ts.ratesUnavailable;
  return (
    <p
      role="status"
      className={`text-sm ${state.kind === "error" ? "text-bad" : "text-ink-2"}`}
      data-testid="rates-status"
    >
      {text}
    </p>
  );
}
