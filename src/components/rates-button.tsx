"use client";
import { useState } from "react";
import { useOnline } from "@/components/pwa";
import { useI18n } from "@/i18n/client";
import { rateDateText, type Rates } from "@/lib/rates";

/**
 * Fills the USD and GBP rates with today's ECB rates. The rates stay editable: this only
 * replaces what is typed, once, when pressed.
 */
export function RatesButton({
  onRates,
  after,
}: {
  onRates: (r: Rates) => void;
  /** Added to the message, e.g. what to press to keep the rates. */
  after?: string;
}) {
  const online = useOnline();
  const { locale, t } = useI18n();
  const ts = t.settings;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null);

  const run = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/rates", { cache: "no-store" });
      const j = (await res.json()) as Partial<Rates> & { error?: string };
      if (!res.ok || typeof j.usd_to_eur !== "number" || typeof j.gbp_to_eur !== "number") {
        setMsg({ text: ts.ratesUnavailable, error: true });
        return;
      }
      onRates(j as Rates);
      setMsg({
        text:
          ts.ecbRates(
            rateDateText(j.date!, locale),
            j.usd_to_eur.toLocaleString(locale === "pt" ? "pt-PT" : "en-GB", {
              maximumFractionDigits: 4,
            }),
            j.gbp_to_eur.toLocaleString(locale === "pt" ? "pt-PT" : "en-GB", {
              maximumFractionDigits: 4,
            }),
          ) + (after ? ` ${after}` : ""),
        error: false,
      });
    } catch {
      setMsg({ text: ts.ratesCheckConnection, error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <button
        type="button"
        onClick={run}
        disabled={!online || busy}
        className="btn btn-sm"
        title={online ? undefined : ts.needsConnection}
      >
        {busy ? ts.gettingRates : ts.useTodaysRate}
      </button>
      <p
        role="status"
        className={`text-sm ${msg?.error ? "text-bad" : "text-ink-2"}`}
        data-testid="rates-status"
      >
        {msg?.text ?? ""}
      </p>
    </div>
  );
}
