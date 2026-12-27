/**
 * PWA and App Shell Bootstrap (externalized for strict CSP 'script-src self')
 * Never auto-reloads open tabs when a new service worker installs — users choose
 * when to apply updates via the DeployVersionWatcher banner.
 */
const USER_APPROVED_SW_RELOAD_FLAG = "__hkUserApprovedSwReload";

export function approveServiceWorkerReload(): void {
  if (typeof window !== "undefined") {
    (window as unknown as Record<string, boolean>)[USER_APPROVED_SW_RELOAD_FLAG] = true;
  }
}

export function initPwaBootstrap(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  // Synchronize canonical link dynamically
  try {
    const canonical = document.getElementById("canonical-link");
    if (canonical) {
      canonical.setAttribute("href", window.location.href.split("?")[0]);
    }
  } catch {
    // Non-fatal
  }

  // Register Service Worker cleanly across web, Android WebView, and iOS Safari PWA
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((registration) => {
          // If an update is already waiting from an earlier visit, surface the banner quietly.
          if (registration.waiting && navigator.serviceWorker.controller) {
            window.dispatchEvent(
              new CustomEvent("sw-update-available", { detail: registration }),
            );
          }

          registration.addEventListener("updatefound", () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener("statechange", () => {
              if (
                newWorker.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                window.dispatchEvent(
                  new CustomEvent("sw-update-available", { detail: registration }),
                );
              }
            });
          });
        })
        .catch((err) => {
          console.warn("SW registration skipped:", err);
        });

      let refreshing = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        const userApproved = Boolean(
          (window as unknown as Record<string, boolean>)[USER_APPROVED_SW_RELOAD_FLAG],
        );
        if (userApproved && !refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    });
  }
}
