"use client";
import { createBrowserClient, parse, serialize } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, capCookie, cookieOptions } from "./config";
import type { Database } from "./types";

let client: ReturnType<typeof createBrowserClient<Database>> | null = null;

/** Browser Supabase client (anon key + the user's session cookie). */
export function createClient() {
  client ??= createBrowserClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookieOptions,
    cookies: {
      getAll: () =>
        Object.entries(parse(document.cookie)).map(([name, value]) => ({
          name,
          value: value ?? "",
        })),
      setAll: (list) => {
        list.forEach(({ name, value, options }) => {
          document.cookie = serialize(name, value, capCookie(options));
        });
      },
    },
  });
  return client;
}
