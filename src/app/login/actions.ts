"use server";
import { redirect } from "next/navigation";
import { safeNext, usernameToEmail } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error: string | null };

const GENERIC_ERROR = "Wrong username or password.";

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const username = String(form.get("username") ?? "");
  const password = String(form.get("password") ?? "");
  const next = safeNext(String(form.get("next") ?? ""));

  const email = usernameToEmail(username);
  // Same message for a malformed username, an unknown user and a wrong password.
  if (!email || password.length === 0 || password.length > 200) return { error: GENERIC_ERROR };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429) return { error: "Too many attempts. Wait a minute and try again." };
    if (error.status && error.status >= 500) return { error: "Sign-in is unavailable right now." };
    return { error: GENERIC_ERROR };
  }
  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  // This device only: with one shared account, signing out on one phone must not
  // sign out the other person.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
