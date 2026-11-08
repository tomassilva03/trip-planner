import type { Metadata } from "next";
import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { NewTripForm } from "./new-trip-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.app.newTrip };
}

export default async function NewTripPage() {
  const { t } = await getI18n();
  const db = await createClient();
  const { data: trips } = await db
    .from("trips")
    .select("id, name")
    .order("start_date", { ascending: false });
  return (
    <main className="mx-auto w-full max-w-[1100px] px-4 pt-6 sm:px-6">
      <p className="mb-3 text-sm">
        <Link href="/" className="link">
          ← {t.app.allTrips}
        </Link>
      </p>
      <h1 className="font-display text-[2.5rem] leading-none">{t.app.newTrip}</h1>
      <p className="mt-2 mb-6 text-ink-2">{t.settings.newTripIntro}</p>
      <NewTripForm trips={trips ?? []} />
    </main>
  );
}
