import { signOut } from "@/app/login/actions";

export function SignOutButton() {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className="h-10 rounded-lg border border-line bg-surface px-3 text-sm hover:bg-grid"
      >
        Sign out
      </button>
    </form>
  );
}
