"use client";
import Link from "next/link";
import type { TripData } from "@/lib/data";
import { BudgetPanel } from "./budget-panel";
import { DaysPanel } from "./days-panel";
import { Icon } from "./icons";
import { useI18n } from "@/i18n/client";
import { TripApp } from "./trip-app";

export function TripPage({ initial }: { initial: TripData }) {
  const { t } = useI18n();
  return (
    <TripApp
      initial={initial}
      headerExtra={
        initial.canEdit ? (
          <Link href={`/trips/${initial.trip.id}/settings`} className="btn btn-glass btn-sm">
            <Icon name="settings" size={18} />
            {t.trip.settings}
          </Link>
        ) : (
          <span
            className="rounded-full bg-white/95 px-3 py-1 text-sm font-medium text-[#1d2125]"
            data-testid="view-only"
          >
            {t.trip.viewOnly}
          </span>
        )
      }
      panels={{
        days: (s) => <DaysPanel state={s} />,
        budget: (s) => <BudgetPanel state={s} />,
      }}
    />
  );
}
