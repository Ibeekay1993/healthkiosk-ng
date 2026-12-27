import { useEffect, useState, useCallback } from "react";
import { Download, X, Share, PlusSquare, Smartphone, MoreVertical, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const STORAGE_INSTALLED_KEY = "healthkiosk_pwa_installed";
const STORAGE_DISMISSED_UNTIL_KEY = "healthkiosk_pwa_dismissed_until";
const SNOOZE_DURATION_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    window.dispatchEvent(new CustomEvent("pwa-prompt-ready"));
  });

  window.addEventListener("appinstalled", () => {
    localStorage.setItem(STORAGE_INSTALLED_KEY, "true");
    globalDeferredPrompt = null;
    window.dispatchEvent(new CustomEvent("pwa-installed-success"));
  });
}

export function getDeferredInstallPrompt(): BeforeInstallPromptEvent | null {
  return globalDeferredPrompt;
}

export function isRunningInsideNativeOrStandaloneApp(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as Window & { Capacitor?: { isNativePlatform?: () => boolean } };
  const isCapacitorNative = Boolean(win.Capacitor?.isNativePlatform?.());
  const isStandaloneMode =
    isCapacitorNative ||
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    document.referrer.includes("android-app://");

  if (isStandaloneMode) {
    try {
      localStorage.setItem(STORAGE_INSTALLED_KEY, "true");
    } catch {
      // Ignore private storage error
    }
    return true;
  }

  try {
    return localStorage.getItem(STORAGE_INSTALLED_KEY) === "true";
  } catch {
    return false;
  }
}

function isInstallPromptDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const dismissedUntil = localStorage.getItem(STORAGE_DISMISSED_UNTIL_KEY);
    if (!dismissedUntil) return false;
    const expiry = parseInt(dismissedUntil, 10);
    return !isNaN(expiry) && Date.now() < expiry;
  } catch {
    return false;
  }
}

export function InstallAppPrompt() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(globalDeferredPrompt);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    setDeferredPrompt(globalDeferredPrompt);
    if (
      !user ||
      location.pathname === "/login" ||
      location.pathname === "/register" ||
      location.pathname === "/download" ||
      location.pathname === "/install"
    ) {
      setShowBanner(false);
      return;
    }

    if (isRunningInsideNativeOrStandaloneApp()) {
      setIsStandalone(true);
      return;
    }

    if (isInstallPromptDismissed()) {
      return;
    }

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));
    setIsAndroid(/android/.test(ua));

    const timer = window.setTimeout(() => {
      if (!isRunningInsideNativeOrStandaloneApp() && !isInstallPromptDismissed()) {
        setShowBanner(true);
      }
    }, 3000);

    const handlePromptReady = () => {
      setDeferredPrompt(globalDeferredPrompt);
      if (!isRunningInsideNativeOrStandaloneApp() && !isInstallPromptDismissed()) {
        setShowBanner(true);
      }
    };

    const handleInstalled = () => {
      setIsStandalone(true);
      setShowBanner(false);
      setShowGuideModal(false);
    };

    window.addEventListener("pwa-prompt-ready", handlePromptReady);
    window.addEventListener("pwa-installed-success", handleInstalled);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pwa-prompt-ready", handlePromptReady);
      window.removeEventListener("pwa-installed-success", handleInstalled);
    };
  }, [location.pathname, user]);

  const handleInstallClick = useCallback(async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          localStorage.setItem(STORAGE_INSTALLED_KEY, "true");
          setShowBanner(false);
          setDeferredPrompt(null);
          globalDeferredPrompt = null;
          return;
        }
        localStorage.setItem(STORAGE_DISMISSED_UNTIL_KEY, String(Date.now() + SNOOZE_DURATION_MS));
        setShowBanner(false);
        return;
      } catch (err) {
        console.warn("PWA prompt error:", err);
      }
    }
    setShowGuideModal(true);
  }, [deferredPrompt]);

  const handleDismiss = useCallback(() => {
    localStorage.setItem(STORAGE_DISMISSED_UNTIL_KEY, String(Date.now() + SNOOZE_DURATION_MS));
    setShowBanner(false);
  }, []);

  if (!user || isStandalone || !showBanner) return null;

  return (
    <>
      <aside
        aria-label="Install HealthKiosk NG Mobile App"
        className="fixed bottom-20 left-3 right-3 z-40 rounded-lg border border-border bg-card p-3.5 text-foreground shadow-sm sm:bottom-4 sm:left-auto sm:right-4 sm:max-w-md"
      >
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-lg border border-border bg-background flex items-center justify-center shrink-0 p-1 overflow-hidden">
            <img src="/icon-192.png" alt="HealthKiosk NG" className="h-full w-full object-contain rounded-md" />
          </div>

          <div className="flex-1 min-w-0 pr-1">
            <p className="text-xs sm:text-sm font-medium text-foreground leading-snug">
              Install HealthKiosk NG
            </p>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 leading-relaxed">
              {isAndroid
                ? "Download the Android APK or install directly from your browser."
                : isIOS
                  ? "Add HealthKiosk NG to your iPhone Home Screen in two taps."
                  : "Available for Android APK, iOS, and desktop across all care roles."}
            </p>

            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              <Button
                size="sm"
                onClick={() => navigate("/download")}
                className="h-7 px-3 text-xs rounded-md flex items-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.6} />
                {isAndroid ? "Download APK" : "Install App"}
              </Button>
              {!isAndroid && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleInstallClick}
                  className="h-7 px-2.5 text-xs rounded-md"
                >
                  Quick Guide <ExternalLink className="h-3 w-3 ml-1" strokeWidth={1.6} />
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDismiss}
                className="h-7 px-2 text-xs text-muted-foreground rounded-md"
              >
                Later
              </Button>
            </div>
          </div>

          <button
            onClick={handleDismiss}
            className="text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors shrink-0"
            aria-label="Close install prompt"
          >
            <X className="h-4 w-4" strokeWidth={1.6} />
          </button>
        </div>
      </aside>

      <Dialog open={showGuideModal} onOpenChange={setShowGuideModal}>
        <DialogContent className="sm:max-w-md bg-card text-foreground p-6 rounded-lg">
          <DialogHeader>
            <div className="mx-auto h-10 w-10 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#263840] flex items-center justify-center mb-2">
              <Smartphone className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <DialogTitle className="text-center text-lg font-medium text-foreground">
              Install HealthKiosk NG
            </DialogTitle>
            <DialogDescription className="text-center text-xs text-muted-foreground">
              Follow these steps on iOS or Android browsers
            </DialogDescription>
          </DialogHeader>

          {isIOS ? (
            <div className="space-y-3 my-2 text-xs sm:text-sm text-foreground">
              <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border border-border">
                <div className="h-6 w-6 rounded-md bg-background border border-border text-foreground flex items-center justify-center font-mono text-xs shrink-0">
                  1
                </div>
                <div>
                  <p className="font-medium text-foreground">Tap the Share button in Safari</p>
                  <p className="text-muted-foreground text-xs mt-0.5 flex items-center gap-1">
                    Tap <Share className="h-3.5 w-3.5 text-[#263840] inline" strokeWidth={1.5} /> in Safari's toolbar.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border border-border">
                <div className="h-6 w-6 rounded-md bg-background border border-border text-foreground flex items-center justify-center font-mono text-xs shrink-0">
                  2
                </div>
                <div>
                  <p className="font-medium text-foreground">Select "Add to Home Screen"</p>
                  <p className="text-muted-foreground text-xs mt-0.5 flex items-center gap-1">
                    Tap <PlusSquare className="h-3.5 w-3.5 text-[#263840] inline" strokeWidth={1.5} /> <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 my-2 text-xs sm:text-sm text-foreground">
              <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border border-border">
                <div className="h-6 w-6 rounded-md bg-background border border-border text-foreground flex items-center justify-center font-mono text-xs shrink-0">
                  1
                </div>
                <div>
                  <p className="font-medium text-foreground">Open browser menu or download APK</p>
                  <p className="text-muted-foreground text-xs mt-0.5 flex items-center gap-1">
                    Tap <MoreVertical className="h-3.5 w-3.5 inline" /> and select <strong>Install app</strong>, or download the Android APK directly.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button
              className="w-full"
              onClick={() => {
                setShowGuideModal(false);
                navigate("/download");
              }}
            >
              Open Download Center
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                setShowGuideModal(false);
                localStorage.setItem(STORAGE_DISMISSED_UNTIL_KEY, String(Date.now() + SNOOZE_DURATION_MS));
              }}
            >
              Dismiss
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
