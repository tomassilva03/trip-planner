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
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <p className="mb-2 text-sm">
        <Link href="/" className="link">
          ← All trips
        </Link>
      </p>
      <h1 className="font-display mb-8 text-[2.25rem] leading-none font-semibold">New trip</h1>
      <NewTripForm trips={trips ?? []} />
    </main>
  );
}
