import { execSync } from "node:child_process";
import { adminClient } from "../../scripts/lib/admin";

/**
 * Every e2e run starts from the unchanged seed and without trips left over from an
 * earlier failed run. Local Supabase only.
 */
export default async function globalSetup() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!/127\.0\.0\.1|localhost/.test(url)) {
    throw new Error("E2E tests reset the seed, so they only run against a local Supabase.");
  }
  const db = adminClient();
  await db.from("trips").delete().like("name", "Lisbon test%");
  execSync("npm run seed -- --reset", { stdio: "ignore" });
}
