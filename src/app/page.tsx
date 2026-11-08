import { SignOutButton } from "@/components/sign-out-button";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Trips</h1>
        <SignOutButton />
      </div>
    </main>
  );
}
