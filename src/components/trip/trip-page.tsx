"use client";
import type { TripData } from "@/lib/data";
import { SignOutButton } from "@/components/sign-out-button";
import { BudgetPanel } from "./budget-panel";
import { DaysPanel } from "./days-panel";
import { TripApp } from "./trip-app";

export function TripPage({ initial }: { initial: TripData }) {
  return (
    <TripApp
      initial={initial}
      headerExtra={<SignOutButton />}
      panels={{
        days: (s) => <DaysPanel state={s} />,
        budget: (s) => <BudgetPanel state={s} />,
      }}
    />
  );
}
