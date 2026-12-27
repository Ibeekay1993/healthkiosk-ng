import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { approveServiceWorkerReload } from "@/lib/pwaBootstrap";

const BUILD_META_KEY = "healthkiosk-build-id";
const VERSION_CHECK_INTERVAL_MS = 5 * 60 * 1000; // Check at most every 5 minutes
const VISIBILITY_THROTTLE_MS = 60 * 1000;

export function DeployVersionWatcher() {
  const [updateReady, setUpdateReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const waitingRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const lastCheckAtRef = useRef(0);

  useEffect(() => {
    let cancelled = false;

    const checkVersion = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastCheckAtRef.current < VISIBILITY_THROTTLE_MS) return;
      lastCheckAtRef.current = now;

      try {
        const response = await fetch(`/build-meta.json?t=${now}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });

        if (!response.ok || cancelled) return;

        const meta = (await response.json()) as { buildId?: string };
        if (!meta.buildId) return;

        const storedBuildId = sessionStorage.getItem(BUILD_META_KEY);

        if (!storedBuildId) {
          sessionStorage.setItem(BUILD_META_KEY, meta.buildId);
          return;
        }

        // Never forcibly reload the user's open page — show a calm non-blocking prompt instead.
        if (storedBuildId !== meta.buildId) {
          sessionStorage.setItem(BUILD_META_KEY, meta.buildId);
          setDismissed(false);
          setUpdateReady(true);
        }
      } catch (error) {
        console.warn("HealthKiosk NG: version check failed.", error);
      }
    };

    void checkVersion(true);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkVersion(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    const interval = window.setInterval(() => {
      void checkVersion(false);
    }, VERSION_CHECK_INTERVAL_MS);

    const handleSwUpdate = (event: Event) => {
      if (cancelled) return;
      waitingRegRef.current = (event as CustomEvent).detail as ServiceWorkerRegistration;
      setDismissed(false);
      setUpdateReady(true);
    };

    window.addEventListener("sw-update-available", handleSwUpdate);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.clearInterval(interval);
      window.removeEventListener("sw-update-available", handleSwUpdate);
    };
  }, []);

  if (!updateReady || dismissed) return null;

  const handleRefresh = () => {
    const reg = waitingRegRef.current;
    approveServiceWorkerReload();
    if (reg?.waiting) {
      reg.waiting.postMessage({ type: "SKIP_WAITING" });
    } else {
      const url = new URL(window.location.href);
      url.searchParams.set("reload_t", String(Date.now()));
      window.location.replace(url.toString());
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 left-4 right-4 z-50 flex justify-center sm:bottom-5 sm:left-auto sm:right-5 sm:justify-end"
    >
      <div className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border border-border bg-white px-3.5 py-2.5 text-foreground shadow-md">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-accent text-primary"
        >
          <RefreshCw size={15} strokeWidth={1.7} />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-tight text-foreground">
            Update ready
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Refresh when convenient to load the latest release.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-clinical"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss update notification"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default DeployVersionWatcher;
