import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TripPage } from "@/components/trip/trip-page";
import { loadTrip } from "@/lib/data";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadTrip((await params).id);
  return { title: data?.trip.name ?? "Trip" };
}

export default async function Page({ params }: Props) {
  const data = await loadTrip((await params).id);
  if (!data) notFound();
  return <TripPage key={data.trip.id} initial={data} />;
}
