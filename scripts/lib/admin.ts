/** Service-role Supabase client for local scripts only. Never import this from src/. */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { nodeRealtime } from "../../src/lib/supabase/node-realtime";
import type { Database } from "../../src/lib/supabase/types";

// ENV_FILE=.env.cloud points the scripts at the hosted project; .env.local is the default.
// WIKIMEDIA_CONTACT and other local-only settings still come from .env.local.
const envFile = process.env.ENV_FILE ?? ".env.local";
config({ path: envFile, quiet: true });
if (envFile !== ".env.local") config({ path: ".env.local", quiet: true });
console.log(`Using ${envFile}: ${process.env.NEXT_PUBLIC_SUPABASE_URL}`);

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
