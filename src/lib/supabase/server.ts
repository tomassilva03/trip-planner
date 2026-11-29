import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL, capCookie, cookieOptions } from "./config";
import type { Database } from "./types";
import { nodeRealtime } from "./node-realtime";
import { isViewer } from "@/lib/auth";

/** Supabase client for Server Components, Server Actions and Route Handlers. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookieOptions,
    realtime: nodeRealtime,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, capCookie(options)),
          );
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** Returns the signed-in user id, or null. Verifies the session with Supabase Auth. */
export async function getUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims?.sub as string | undefined) ?? null;
}

/** True when the signed-in login may change trips (it is not a view-only account). */
export async function canEdit(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return Boolean(data?.claims?.sub) && !isViewer(data?.claims);
}

/**
 * Client for Server Actions that write: needs a session from an editor. Viewers are
 * refused here before anything is sent; the database refuses them too (RLS).
 */
export async function editorSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) throw new Error("Not signed in");
  if (isViewer(data.claims)) throw new Error(VIEW_ONLY);
  return supabase;
}

/** The error a view-only login gets from a write (translated in server-errors.ts). */
export const VIEW_ONLY = "This account can only view trips";
