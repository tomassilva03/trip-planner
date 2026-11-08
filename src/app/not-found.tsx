import Link from "next/link";
import { getI18n } from "@/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <main className="mx-auto max-w-md px-5 py-16 text-center">
      <h1 className="font-display mb-2 text-3xl">{t.app.notFound}</h1>
      <p className="mb-6 text-ink-2">{t.app.notFoundText}</p>
      <Link href="/" className="link">
        {t.app.backToTrips}
      </Link>
    </main>
  );
}
