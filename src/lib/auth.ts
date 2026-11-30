/** Username rules and the username -> Supabase email mapping. */
export const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;

export function authEmailDomain(): string {
  const d = (process.env.AUTH_EMAIL_DOMAIN ?? "").trim().toLowerCase();
  return d || "planner.local";
}

/** Returns the email for a username, or null if the username is not valid. */
export function usernameToEmail(username: string, domain = authEmailDomain()): string | null {
  let u = username.trim().toLowerCase();
  // People sometimes type the full address they saw in Supabase: accept it for our domain.
  if (u.endsWith(`@${domain}`)) u = u.slice(0, -(domain.length + 1));
  if (!USERNAME_RE.test(u)) return null;
  return `${u}@${domain}`;
}

/**
 * True for a view-only login: its app_metadata says "role": "viewer". Only the
 * service-role key can set app_metadata, and the database enforces the same rule.
 */
export function isViewer(claims: { app_metadata?: unknown } | null | undefined): boolean {
  const meta = claims?.app_metadata;
  return !!meta && typeof meta === "object" && (meta as { role?: unknown }).role === "viewer";
}

/** Pages that only editors can open (viewers are sent back to the trip or the list). */
export function editorOnlyRedirect(pathname: string): string | null {
  if (pathname === "/trips/new") return "/";
  const m = pathname.match(/^\/trips\/([^/]+)\/settings\/?$/);
  return m ? `/trips/${m[1]}` : null;
}

/** Paths that can be opened without a session (no trip data on any of them). */
export function isPublicPath(pathname: string): boolean {
  return (
    pathname === "/login" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/offline" ||
    // The daily database keep-alive: only Vercel's scheduler can run it (handleSchedule).
    pathname === "/api/keepalive" ||
    pathname.startsWith("/icons/")
  );
}

/** Only allow same-site relative redirects after login. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (next.startsWith("/login")) return "/";
  return next;
}
