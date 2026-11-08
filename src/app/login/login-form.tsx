"use client";
import { useActionState } from "react";
import { useI18n } from "@/i18n/client";
import { signIn, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, { error: null });
  const { t } = useI18n();
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <label className="field-label">
        {t.app.username}
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          className="field h-12 text-base"
        />
      </label>
      <label className="field-label">
        {t.app.password}
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="field h-12 text-base"
        />
      </label>
      <p id="login-error" role="alert" aria-live="polite" className="min-h-5 text-sm text-bad">
        {state.error}
      </p>
      <button type="submit" disabled={pending} className="btn btn-primary h-12 text-base">
        {pending ? t.app.signingIn : t.app.signIn}
      </button>
    </form>
  );
}
