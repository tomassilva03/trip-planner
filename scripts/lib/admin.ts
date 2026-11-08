/** Service-role Supabase client for local scripts only. Never import this from src/. */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { nodeRealtime } from "../../src/lib/supabase/node-realtime";
import type { Database } from "../../src/lib/supabase/types";

config({ path: ".env.local", quiet: true });

export function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: nodeRealtime,
  });
}
