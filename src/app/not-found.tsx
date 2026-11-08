import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-5 py-16 text-center">
      <h1 className="font-display mb-2 text-3xl font-semibold">Not found</h1>
      <p className="mb-6 text-ink-2">That page or trip does not exist.</p>
      <Link href="/" className="link">
        Back to your trips
      </Link>
    </main>
  );
}
