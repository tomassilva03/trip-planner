/**
 * Creates (or resets the password of) a login. Handy for local development;
 * in production you can do the same in the Supabase dashboard.
 *
 *   npm run create-user -- <username> <password>
 *   npm run create-user -- --viewer <username> <password>   (view-only: can see, not change)
 *   npm run create-user -- --e2e        (uses E2E_USERNAME / E2E_PASSWORD from .env.local)
 *   npm run create-user -- --e2e-viewer (uses E2E_VIEWER_USERNAME / E2E_VIEWER_PASSWORD)
 *
 * Running it again for an existing username updates the password and sets the role to
 * match: with --viewer the login becomes view-only, without it the login can edit.
 */
import { adminClient } from "./lib/admin";
import { usernameToEmail } from "../src/lib/auth";

function parse(args: string[]): { username: string; password: string; viewer: boolean } {
  if (args[0] === "--e2e") {
    return {
      username: process.env.E2E_USERNAME ?? "",
      password: process.env.E2E_PASSWORD ?? "",
      viewer: false,
    };
  }
  if (args[0] === "--e2e-viewer") {
    return {
      username: process.env.E2E_VIEWER_USERNAME ?? "",
      password: process.env.E2E_VIEWER_PASSWORD ?? "",
      viewer: true,
    };
  }
  const viewer = args[0] === "--viewer";
  const [username = "", password = ""] = viewer ? args.slice(1) : args;
  return { username, password, viewer };
}

async function main() {
  const { username, password, viewer } = parse(process.argv.slice(2));
  const email = usernameToEmail(username);
  if (!email || !password || password.length < 12) {
    console.error(
      "Usage: npm run create-user -- [--viewer] <username> <password at least 12 chars>",
    );
    process.exit(1);
  }
  // The role lives in app_metadata, which only the service-role key can change.
  const app_metadata = { role: viewer ? "viewer" : "editor" };
  const kind = viewer ? "view-only" : "editor";

  const db = adminClient();
  const { data: list, error: listErr } = await db.auth.admin.listUsers({ perPage: 1000 });
  if (listErr) throw listErr;
  const existing = list.users.find((u) => u.email === email);
  if (existing) {
    const { error } = await db.auth.admin.updateUserById(existing.id, { password, app_metadata });
    if (error) throw error;
    console.log(`Updated ${username} (${email}): new password, ${kind}.`);
  } else {
    const { error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata,
    });
    if (error) throw error;
    console.log(`Created ${username} (${email}), ${kind}.`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
