import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { CoverPicker } from "./cover-picker";
import { SettingsForm } from "./settings-form";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Trip settings" };

export default async function SettingsPage({ params }: Props) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = await createClient();
  const [{ data: trip }, { data: items }, { data: photos }] = await Promise.all([
    db.from("trips").select("*").eq("id", id).maybeSingle(),
    db.from("budget_items").select("*").eq("trip_id", id).order("position"),
    db
      .from("places")
      .select("id, name")
      .eq("trip_id", id)
      .not("photo_path", "is", null)
      .order("name"),
  ]);
  if (!trip) notFound();
  const n = (v: unknown) => Number(v);
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link href={`/trips/${id}`} className="link text-sm">
          ← Back to {trip.name}
        </Link>
        <SignOutButton />
      </div>
      <h1 className="font-display mb-8 text-[2.25rem] leading-none">Trip settings</h1>
      <div className="mb-6">
        <CoverPicker tripId={id} current={trip.cover_place_id} places={photos ?? []} />
      </div>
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
