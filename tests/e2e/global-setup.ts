import { execSync } from "node:child_process";

/** Every e2e run starts from the unchanged seed (local Supabase only). */
export default function globalSetup() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!/127\.0\.0\.1|localhost/.test(url)) {
    throw new Error("E2E tests reset the seed, so they only run against a local Supabase.");
  }
  execSync("npm run seed -- --reset", { stdio: "ignore" });
}
