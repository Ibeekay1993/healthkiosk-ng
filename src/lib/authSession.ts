import { supabase } from "@/integrations/supabase/client";
import { clearClientHealthCaches } from "@/lib/authQueryCache";
import {
  AUTH_SYNC_CHANNEL,
  AUTH_SYNC_STORAGE_KEY,
  LAST_ACTIVITY_STORAGE_KEY,
  SESSION_START_STORAGE_KEY,
  SESSION_SUBJECT_STORAGE_KEY,
  withAuthTimeout,
} from "@/lib/sessionPolicy";
import { queryClient } from "@/providers/queryClient";

export function scrubSupabaseAuthStorage(): void {
  if (typeof window === "undefined") return;
  try {
    for (const storage of [window.localStorage, window.sessionStorage]) {
      const keys = Object.keys(storage);
      for (const key of keys) {
        if (
          (key.startsWith("sb-") && (key.includes("-auth-token") || key.includes("-code-verifier"))) ||
          key === LAST_ACTIVITY_STORAGE_KEY ||
          key === SESSION_START_STORAGE_KEY ||
          key === SESSION_SUBJECT_STORAGE_KEY
        ) {
          storage.removeItem(key);
        }
      }
    }
  } catch {
    // Storage cleanup is best-effort under private/restricted contexts
  }
}

export function broadcastAuthSignOut(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTH_SYNC_STORAGE_KEY, `logout:${Date.now()}`);
  } catch {
    // Ignore storage quota errors
  }
  try {
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel(AUTH_SYNC_CHANNEL);
      channel.postMessage({ type: "LOGOUT" });
      channel.close();
    }
  } catch {
    // BroadcastChannel unavailable in older webviews
  }
}

/**
 * Revokes the active session on the Supabase GoTrue server and guarantees full
 * local token, cached PHI, and React Query removal even if the network times out.
 */
export async function performSecureSignOut(options?: {
  scope?: "local" | "global";
  broadcast?: boolean;
}): Promise<void> {
  const scope = options?.scope ?? "local";
  const broadcast = options?.broadcast ?? true;

  try {
    await withAuthTimeout(supabase.auth.signOut({ scope }), 8_000);
  } catch (err) {
    console.warn("Secure sign-out server call did not complete cleanly; forcing local token scrub.", err);
  } finally {
    scrubSupabaseAuthStorage();
    clearClientHealthCaches();
    void queryClient.cancelQueries();
    queryClient.clear();
    if (broadcast) {
      broadcastAuthSignOut();
    }
  }
}
