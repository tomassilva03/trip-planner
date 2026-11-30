/**
 * Keeps the free Supabase project from pausing (it pauses after a week without use).
 * Runs once a day as a private Vercel Schedules function (see vercel.json): only the
 * scheduler can call it, and handleSchedule answers 400 to anything else.
 */
import { createClient } from "@supabase/supabase-js";
import { handleSchedule } from "@vercel/schedules";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { nodeRealtime } from "@/lib/supabase/node-realtime";
import type { Database } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export const POST = handleSchedule(async (run) => {
  const db = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: nodeRealtime,
  });
  const { data, error } = await db.rpc("keepalive");
  // A thrown error shows as a failed run in the project's Schedules history.
  if (error) throw new Error(`keepalive failed: ${error.message}`);
  console.log(`keepalive ${run.executionId}: database answered at ${data}`);
});
