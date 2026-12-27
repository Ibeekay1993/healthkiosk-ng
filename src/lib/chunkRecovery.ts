const RELOAD_STORAGE_KEY = "hk_last_auto_reload_at";
const RELOAD_COOLDOWN_MS = 15_000;

export async function clearAppCachesAndWorkers(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if ("caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
  } catch {
    // Ignore storage/service-worker cleanup failures in restricted webviews
  }
}

export async function recoverFromStaleChunk(force = false): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const now = Date.now();
  const lastStr = sessionStorage.getItem(RELOAD_STORAGE_KEY);
  const lastTime = lastStr ? parseInt(lastStr, 10) : 0;

  if (!force && Number.isFinite(lastTime) && lastTime > 0 && now - lastTime <= RELOAD_COOLDOWN_MS) {
    return false;
  }

  sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
  await clearAppCachesAndWorkers();

  const url = new URL(window.location.href);
  url.searchParams.set("reload_t", String(now));
  window.location.replace(url.toString());
  return true;
}

export function isStaleChunkErrorMessage(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message || error.toString()
      : typeof error === "string"
        ? error
        : "";
  return (
    message.includes("Loading CSS chunk") ||
    message.includes("Failed to fetch dynamically imported module") ||
    message.includes("Importing a module script failed") ||
    message.includes("ChunkLoadError") ||
    message.includes("Unable to preload CSS")
  );
}
