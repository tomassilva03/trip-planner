"use client";
import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

const inputClass = "h-12 rounded-lg border border-line bg-surface px-3 text-base text-ink";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, { error: null });
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <label className="flex flex-col gap-1 text-sm text-ink-2">
        Username
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-ink-2">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </label>
      <p id="login-error" role="alert" aria-live="polite" className="min-h-5 text-sm text-bad">
        {state.error}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-lg bg-accent text-base font-semibold text-on-accent disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
