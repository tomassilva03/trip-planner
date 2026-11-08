"use client";
import { signOut } from "@/app/login/actions";
import { clearOfflineData } from "./pwa";

/** Signs out this device and removes the offline copies of the trips. */
export function SignOutButton({ className = "btn btn-sm" }: { className?: string }) {
  return (
    <form
      action={async () => {
        await clearOfflineData();
        await signOut();
      }}
    >
      <button type="submit" className={className}>
        Sign out
      </button>
    </form>
  );
}
