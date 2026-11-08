import type { Metadata } from "next";
import { LanguageSwitch } from "@/components/language-switch";
import { RouteMark } from "@/components/route-mark";
import { getI18n } from "@/i18n/server";
import { safeNext } from "@/lib/auth";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.app.signIn };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const { t } = await getI18n();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-col justify-center px-5 py-10">
      <div data-enter className="panel px-6 pt-7 pb-6 sm:px-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <RouteMark className="h-8 w-24" />
          <LanguageSwitch />
        </div>
        <h1 className="font-display mb-6 text-[2rem] leading-none">{t.app.name}</h1>
        <LoginForm next={safeNext(next)} />
      </div>
    </main>
  );
}
