import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { listTrips } from "@/lib/data";
import { eur } from "@/lib/format";
import { dateRangeText } from "@/lib/trip";

export default async function Home() {
  const trips = await listTrips();
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Trips</h1>
        <div className="flex items-center gap-2">
          <Link
            href="/trips/new"
            className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent"
          >
            New trip
          </Link>
          <SignOutButton />
        </div>
      </div>
      {trips.length === 0 ? (
        <p className="rounded-xl border border-dashed border-axis p-6 text-center text-ink-2">
          No trips yet. Create one with “New trip”.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {trips.map((t) => (
            <li key={t.id}>
              <Link
                href={`/trips/${t.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4 hover:border-accent"
              >
                <span>
                  <span className="block text-lg font-semibold">{t.name}</span>
                  <span className="block text-sm text-ink-2">
                    {dateRangeText(t.start_date, t.end_date)} · {t.places} places, {t.planned} on
                    the plan
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-xl font-semibold tabular-nums">{eur(t.total)}</span>
                  <span className="block text-xs text-ink-2">estimated total</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
