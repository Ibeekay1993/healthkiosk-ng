import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { recoverFromStaleChunk } from "@/lib/chunkRecovery";

const BUILD_META_KEY = "healthkiosk-build-id";
const RELOAD_COUNT_KEY = "healthkiosk-build-reload-count";

export function DeployVersionWatcher() {
  const [updateReady, setUpdateReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const waitingRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const location = useLocation();
  const inLiveSession =
    location.pathname.startsWith("/consultation") ||
    location.pathname.startsWith("/video");

  useEffect(() => {
    let cancelled = false;

    const checkVersion = async () => {
      try {
        const response = await fetch(`/build-meta.json?t=${Date.now()}`, {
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

        if (storedBuildId !== meta.buildId) {
          sessionStorage.setItem(BUILD_META_KEY, meta.buildId);
          sessionStorage.removeItem(RELOAD_COUNT_KEY);
          if (!inLiveSession) {
            void recoverFromStaleChunk(false);
            return;
          }
          setDismissed(false);
          setUpdateReady(true);
        }
      } catch (error) {
        console.warn("HealthKiosk NG: version check failed.", error);
      }
    };

    void checkVersion();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void checkVersion();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    const interval = window.setInterval(() => {
      void checkVersion();
    }, 120_000);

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
  }, [inLiveSession]);

  if (!updateReady || dismissed) return null;

  const handleRefresh = () => {
    const reg = waitingRegRef.current;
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
            Refresh to load the latest release.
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
