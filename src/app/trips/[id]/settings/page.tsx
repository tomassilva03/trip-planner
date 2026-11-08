import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { getI18n } from "@/i18n/server";
import { loadTrip } from "@/lib/data";
import { coverPlace } from "@/lib/travel";
import { dateRangeText } from "@/lib/trip";
import { SettingsForm } from "./settings-form";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.settings.title };
}

export default async function SettingsPage({ params }: Props) {
  const { id } = await params;
  const [data, { locale, t }] = await Promise.all([loadTrip(id), getI18n()]);
  if (!data) notFound();
  const { trip } = data;
  const cover = coverPlace(trip, data.places);
  const covers = data.places
    .filter((p): p is typeof p & { photo_url: string } => !!p.photo_url)
    .map((p) => ({ id: p.id, name: p.name, photo_url: p.photo_url }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="min-h-dvh">
      {/* The trip's cover, as on the trip page, with the way back. */}
      <div className="relative h-[200px] overflow-hidden bg-[#1f2a37] sm:h-[220px]">
        {cover?.photo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover.photo_url}
            alt=""
            width={1600}
            height={900}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_12_16/0.85),rgb(10_12_16/0.35)_50%,rgb(10_12_16/0.5))]"
        />
        <div className="relative mx-auto flex h-full max-w-[1100px] flex-col px-4 text-white sm:px-6">
          <div className="flex items-center justify-between gap-3 pt-3 sm:pt-4">
            <Link href={`/trips/${id}`} className="btn btn-glass btn-sm">
              <span aria-hidden="true">←</span> {t.settings.backToTrip}
            </Link>
            <SignOutButton className="btn btn-glass btn-sm" />
          </div>
          <div className="mt-auto pb-6">
            <h1 className="font-display text-[2.25rem] leading-none text-white sm:text-[2.75rem]">
              {t.settings.title}
            </h1>
            <p className="mt-2 text-[0.9375rem] text-white/90">
              {trip.name} · {dateRangeText(trip.start_date, trip.end_date, locale)}
            </p>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1100px] px-4 pt-6 pb-16 sm:px-6">
        <SettingsForm trip={trip} items={data.budgetItems} covers={covers} />
      </main>
    </div>
  );
}
