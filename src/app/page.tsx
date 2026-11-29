import Link from "next/link";
import { RouteMark } from "@/components/route-mark";
import { LanguageSwitch } from "@/components/language-switch";
import { SignOutButton } from "@/components/sign-out-button";
import { getI18n } from "@/i18n/server";
import { listTrips } from "@/lib/data";
import { canEdit } from "@/lib/supabase/server";
import { eur } from "@/lib/format";
import { dateRangeText } from "@/lib/trip";

export default async function Home() {
  const [trips, { locale, t }, editor] = await Promise.all([listTrips(), getI18n(), canEdit()]);
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-8 pb-12 sm:pt-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <RouteMark className="mb-3 h-5 w-[60px]" />
          <h1 data-enter className="font-display text-[2.5rem] leading-none">
            {t.app.trips}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {editor && (
            <Link href="/trips/new" className="btn btn-primary btn-sm">
              {t.app.newTrip}
            </Link>
          )}
          <LanguageSwitch />
          <SignOutButton />
        </div>
      </div>
      {trips.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-axis p-8 text-center text-ink-2">
          {t.app.noTrips}
        </p>
      ) : (
        <ul className="flex flex-col gap-5">
          {trips.map((trip) => {
            const share = trip.places ? Math.min(1, trip.planned / trip.places) : 0;
            return (
              <li key={trip.id}>
                <Link
                  href={`/trips/${trip.id}`}
                  className="panel card-link group block overflow-hidden"
                >
                  <span className="relative block h-48 overflow-hidden bg-[#1f2a37] sm:h-56">
                    {trip.cover && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={trip.cover}
                        alt=""
                        width={1200}
                        height={600}
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-[600ms] group-hover:scale-[1.03]"
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_12_16/0.8),rgb(10_12_16/0.1)_60%)]"
                    />
                    <span className="absolute inset-x-5 bottom-4 text-white">
                      <span className="font-display block text-[2rem] leading-tight">
                        {trip.name}
                      </span>
                      <span className="mt-0.5 block text-[0.9375rem] text-white/90">
                        {dateRangeText(trip.start_date, trip.end_date, locale)}
                      </span>
                    </span>
                  </span>
                  <span className="grid grid-cols-[1fr_auto] items-end gap-4 p-5">
                    <span className="flex flex-col gap-2 text-sm text-ink-2">
                      <span>{t.app.placesOnPlan(trip.places, trip.planned)}</span>
                      <span
                        aria-hidden="true"
                        className="h-1.5 max-w-56 overflow-hidden rounded-full bg-grid"
                      >
                        <span
                          className="block h-full rounded-full bg-accent"
                          style={{ width: `${Math.round(share * 100)}%` }}
                        />
                      </span>
                    </span>
                    <span className="text-right">
                      <span className="font-display block text-[1.75rem] leading-tight">
                        {eur(trip.total, locale)}
                      </span>
                      <span className="block text-sm text-ink-2">{t.app.estimatedTotal}</span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
