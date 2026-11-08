/**
 * Creates (or resets the password of) the shared login. Handy for local development;
 * in production you can do the same in the Supabase dashboard.
 *
 *   npm run create-user -- <username> <password>
 *   npm run create-user -- --e2e        (uses E2E_USERNAME / E2E_PASSWORD from .env.local)
 */
import { adminClient } from "./lib/admin";
import { usernameToEmail } from "../src/lib/auth";

async function main() {
  const args = process.argv.slice(2);
  const [username, password] =
    args[0] === "--e2e" ? [process.env.E2E_USERNAME ?? "", process.env.E2E_PASSWORD ?? ""] : args;
  const email = usernameToEmail(username ?? "");
  if (!email || !password || password.length < 12) {
    console.error("Usage: npm run create-user -- <username> <password at least 12 chars>");
    process.exit(1);
  }
  const db = adminClient();
  const { data: list, error: listErr } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (listErr) throw listErr;
  const existing = list.users.find((u) => u.email === email);
  if (existing) {
    const { error } = await db.auth.admin.updateUserById(existing.id, { password });
    if (error) throw error;
    console.log(`Updated password for ${username} (${email}).`);
  } else {
    const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    console.log(`Created ${username} (${email}).`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
