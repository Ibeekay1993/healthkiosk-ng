/**
 * PWA and App Shell Bootstrap (externalized for strict CSP 'script-src self')
 */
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
          registration.update().catch((err) => {
            console.warn("Service worker update check failed:", err);
          });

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
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    });
  }
}
