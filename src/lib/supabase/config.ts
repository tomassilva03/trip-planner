import type { CookieOptions } from "@supabase/ssr";

/** Public Supabase settings. Safe for the browser: the anon key only works with RLS. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** A device stays signed in for 30 days after signing in. */
export const SESSION_MAX_AGE_S = 60 * 60 * 24 * 30;

export const cookieOptions = {
  maxAge: SESSION_MAX_AGE_S,
  sameSite: "lax" as const,
  path: "/",
};

/**
 * @supabase/ssr always writes auth cookies with a 400-day lifetime and ignores
 * cookieOptions.maxAge, so every cookie write goes through this cap.
 */
export function capCookie(options: CookieOptions = {}): CookieOptions {
  const maxAge =
    options.maxAge === undefined || options.maxAge > SESSION_MAX_AGE_S
      ? SESSION_MAX_AGE_S
      : options.maxAge;
  const { expires: _drop, ...rest } = options;
  void _drop;
  return { ...rest, maxAge };
}

type AmrEntry = { method?: string; timestamp?: number };

/**
 * True when the session's original sign-in is older than 30 days. Token refreshes keep
 * the `amr` timestamp, so this is a hard limit even for a device used every day.
 */
export function sessionTooOld(claims: Record<string, unknown> | undefined, nowS: number): boolean {
  const amr = (claims?.amr ?? []) as AmrEntry[];
  const signedInAt = Math.max(0, ...amr.map((a) => a.timestamp ?? 0));
  return signedInAt > 0 && nowS - signedInAt > SESSION_MAX_AGE_S;
}
