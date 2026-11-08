import type { Metadata } from "next";
import { RouteMark } from "@/components/route-mark";
import { safeNext } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-col justify-center px-5 py-10">
      <div className="panel px-6 pt-7 pb-6 sm:px-8">
        <RouteMark className="mb-5 h-6 w-[72px]" />
        <h1 className="font-display mb-6 text-[2rem] leading-none font-semibold">Trip planner</h1>
        <LoginForm next={safeNext(next)} />
      </div>
    </main>
  );
}
