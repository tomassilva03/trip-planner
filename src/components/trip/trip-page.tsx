"use client";
import Link from "next/link";
import type { TripData } from "@/lib/data";
import { SignOutButton } from "@/components/sign-out-button";
import { BudgetPanel } from "./budget-panel";
import { DaysPanel } from "./days-panel";
import { TripApp } from "./trip-app";

export function TripPage({ initial }: { initial: TripData }) {
  return (
    <TripApp
      initial={initial}
      headerExtra={
        <div className="flex gap-2">
          <Link
            href={`/trips/${initial.trip.id}/settings`}
            className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-3 text-sm hover:bg-grid"
          >
            Settings
          </Link>
          <SignOutButton />
        </div>
      }
      panels={{
        days: (s) => <DaysPanel state={s} />,
        budget: (s) => <BudgetPanel state={s} />,
      }}
    />
  );
}
