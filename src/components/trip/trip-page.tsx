"use client";
import type { TripData } from "@/lib/data";
import { SignOutButton } from "@/components/sign-out-button";
import { TripApp } from "./trip-app";

export function TripPage({ initial }: { initial: TripData }) {
  return (
    <TripApp
      initial={initial}
      headerExtra={<SignOutButton />}
      panels={{
        days: () => <p className="text-ink-2">Days and map come next.</p>,
        budget: () => <p className="text-ink-2">Budget comes next.</p>,
      }}
    />
  );
}
