import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SettingsForm } from "./settings-form";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Trip settings" };

export default async function SettingsPage({ params }: Props) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await createClient();
  const [{ data: trip }, { data: items }] = await Promise.all([
    db.from("trips").select("*").eq("id", id).maybeSingle(),
    db.from("budget_items").select("*").eq("trip_id", id).order("position"),
  ]);
  if (!trip) notFound();
  const n = (v: unknown) => Number(v);
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <p className="mb-2 text-sm">
        <Link href={`/trips/${id}`} className="text-accent underline-offset-2 hover:underline">
          ← Back to {trip.name}
        </Link>
      </p>
      <h1 className="mb-6 text-2xl font-semibold">Trip settings</h1>
      <SettingsForm
        trip={{
          ...trip,
          usd_to_eur: n(trip.usd_to_eur),
          gbp_to_eur: n(trip.gbp_to_eur),
          buffer_pct: n(trip.buffer_pct),
          food_usd_per_person_day: n(trip.food_usd_per_person_day),
        }}
        items={(items ?? []).map((b) => ({ ...b, unit: n(b.unit), qty: n(b.qty) }))}
      />
    </main>
  );
}
