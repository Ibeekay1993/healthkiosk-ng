import { queryClient } from "@/providers/queryClient";

const LAST_USER_STORAGE_KEY = "healthkiosk-last-auth-user";

export function clearPrivateQueryCacheIfIdentityChanged(nextUserId: string | null | undefined): void {
  if (typeof window === "undefined") return;
  try {
    const prevUserId = window.sessionStorage.getItem(LAST_USER_STORAGE_KEY);
    if (prevUserId && nextUserId && prevUserId !== nextUserId) {
      void queryClient.cancelQueries();
      queryClient.clear();
    }
    if (nextUserId) {
      window.sessionStorage.setItem(LAST_USER_STORAGE_KEY, nextUserId);
    } else {
      window.sessionStorage.removeItem(LAST_USER_STORAGE_KEY);
    }
  } catch {
    // Non-fatal in private browsing / restricted storage
  }
}

export function clearClientHealthCaches(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToScrub = [
      "hk_users",
      "hk_profiles",
      "hk_appointments",
      "hk_vitals_history",
      "hk_consultations",
      "hk_live_sessions",
      "hk_current_session",
      "hk_transactions",
    ];
    for (const key of keysToScrub) {
      window.localStorage.removeItem(key);
    }
    window.sessionStorage.removeItem(LAST_USER_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup restrictions
  }
}
