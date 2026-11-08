"use client";
import { signOut } from "@/app/login/actions";
import { useI18n } from "@/i18n/client";
import { clearOfflineData } from "./pwa";

/** Signs out this device and removes the offline copies of the trips. */
export function SignOutButton({ className = "btn btn-sm" }: { className?: string }) {
  const { t } = useI18n();
  return (
    <form
      action={async () => {
        await clearOfflineData();
        await signOut();
      }}
    >
      <button type="submit" className={className}>
        {t.app.signOut}
      </button>
    </form>
  );
}
