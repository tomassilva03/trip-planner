"use client";
import { signOut } from "@/app/login/actions";
import { clearOfflineData } from "./pwa";

/** Signs out this device and removes the offline copies of the trips. */
export function SignOutButton() {
  return (
    <form
      action={async () => {
        await clearOfflineData();
        await signOut();
      }}
    >
      <button
        type="submit"
        className="h-10 rounded-lg border border-line bg-surface px-3 text-sm hover:bg-grid"
      >
        Sign out
      </button>
    </form>
  );
}
