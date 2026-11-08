import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { NewTripForm } from "./new-trip-form";

export const metadata: Metadata = { title: "New trip" };

export default async function NewTripPage() {
  const db = await createClient();
  const { data: trips } = await db
    .from("trips")
    .select("id, name")
    .order("start_date", { ascending: false });
  return (
    <main className="mx-auto w-full max-w-[1100px] px-4 pt-6 sm:px-6">
      <p className="mb-3 text-sm">
        <Link href="/" className="link">
          ← All trips
        </Link>
      </p>
      <h1 className="font-display text-[2.5rem] leading-none">New trip</h1>
      <p className="mt-2 mb-6 text-ink-2">
        The days are made from the dates. Places, flights and checklists are added on the trip page.
      </p>
      <NewTripForm trips={trips ?? []} />
    </main>
  );
}
