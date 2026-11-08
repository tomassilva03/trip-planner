import Link from "next/link";
import { RouteMark } from "@/components/route-mark";
import { SignOutButton } from "@/components/sign-out-button";
import { listTrips } from "@/lib/data";
import { eur } from "@/lib/format";
import { dateRangeText } from "@/lib/trip";

export default async function Home() {
  const trips = await listTrips();
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-8 pb-12 sm:pt-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <RouteMark className="mb-3 h-5 w-[60px]" />
          <h1 className="font-display text-[2.5rem] leading-none font-semibold">Trips</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/trips/new" className="btn btn-primary btn-sm">
            New trip
          </Link>
          <SignOutButton />
        </div>
      </div>
      {trips.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-axis p-8 text-center text-ink-2">
          No trips yet. Create one with “New trip”.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {trips.map((t) => {
            const share = t.places ? Math.min(1, t.planned / t.places) : 0;
            return (
              <li key={t.id}>
                <Link
                  href={`/trips/${t.id}`}
                  className="panel group grid grid-cols-[1fr_auto] items-end gap-x-4 gap-y-3 p-5 transition-colors hover:border-accent"
                >
                  <span className="min-w-0">
                    <span className="font-display block text-2xl leading-tight font-semibold group-hover:text-accent-ink">
                      {t.name}
                    </span>
                    <span className="mt-1 block text-[0.9375rem] text-ink-2">
                      {dateRangeText(t.start_date, t.end_date)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="font-display block text-2xl leading-tight font-semibold">
                      {eur(t.total)}
                    </span>
                    <span className="block text-sm text-ink-2">estimated total</span>
                  </span>
                  <span className="col-span-2 flex items-center gap-3 text-sm text-ink-2">
                    <span
                      aria-hidden="true"
                      className="h-1.5 max-w-48 flex-1 overflow-hidden rounded-full bg-grid"
                    >
                      <span
                        className="block h-full rounded-full bg-accent"
                        style={{ width: `${Math.round(share * 100)}%` }}
                      />
                    </span>
                    <span>
                      {t.places} places, {t.planned} on the plan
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
