import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Briefcase,
  Check,
  Download,
  FlaskConical,
  Monitor,
  PlusSquare,
  RefreshCw,
  Share,
  Shield,
  Smartphone,
  Stethoscope,
  Truck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/clinical/PageHeader";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { getDeferredInstallPrompt } from "@/components/pwa/InstallAppPrompt";

interface ReleaseMetadata {
  version?: string;
  apkUrl?: string;
  fileSizeBytes?: number;
}

const SUPPORTED_ROLES = [
  { role: "Patient", desc: "Symptom triage, doctor video visits, vitals, prescriptions, and labs", icon: User },
  { role: "Doctor", desc: "Patient queue, consultation room, Rx/lab orders, schedule, and payouts", icon: Stethoscope },
  { role: "Pharmacy Partner", desc: "Incoming prescription queue, dispensing confirmation, and ledger", icon: Building2 },
  { role: "Laboratory Partner", desc: "Diagnostic requests, lab result uploads, and payout tracking", icon: FlaskConical },
  { role: "Health Kiosk Partner", desc: "Walk-in vitals intake, station availability, and settlement ledger", icon: Briefcase },
  { role: "Delivery Rider", desc: "Pharmacy pickup dispatch queue, transit status updates, and wallet", icon: Truck },
  { role: "Admin", desc: "Credential review, user directory, financials, settings, and security logs", icon: Shield },
];

const DownloadApp: React.FC = () => {
  const navigate = useNavigate();
  const [release, setRelease] = useState<ReleaseMetadata | null>(null);
  const [activeTab, setActiveTab] = useState<"android" | "ios" | "desktop">(() => {
    if (typeof window === "undefined") return "android";
    const ua = window.navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) return "ios";
    if (/android/.test(ua)) return "android";
    return "android";
  });
  const [canInstallPwa, setCanInstallPwa] = useState(Boolean(getDeferredInstallPrompt()));
  const [apkAvailable, setApkAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const onPromptReady = () => setCanInstallPwa(true);
    window.addEventListener("pwa-prompt-ready", onPromptReady);

    fetch(`/downloads/app-release.json?t=${Date.now()}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ReleaseMetadata | null) => {
        if (controller.signal.aborted) return;
        if (data) setRelease(data);
        const hasValidManifest = Boolean(
          data?.apkUrl && typeof data.fileSizeBytes === "number" && data.fileSizeBytes > 0,
        );
        setApkAvailable(hasValidManifest);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setApkAvailable(false);
        }
      });

    return () => {
      controller.abort();
      window.removeEventListener("pwa-prompt-ready", onPromptReady);
    };
  }, []);

  const handlePwaInstall = async () => {
    const prompt = getDeferredInstallPrompt();
    if (prompt) {
      try {
        await prompt.prompt();
        await prompt.userChoice;
      } catch {
        // Native install prompt cancelled
      }
    }
  };

  const sizeMb = release?.fileSizeBytes
    ? `${(release.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB`
    : "Loading...";

  const apkHref = release?.apkUrl || "/downloads/healthkiosk-ng.apk";

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 pb-24 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="h-9 px-2.5 text-[#263840]">
          <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.6} />
          Back
        </Button>
        <StatusBadge tone="active" label={`Version ${release?.version || "1.1.0"}`} />
      </div>

      <PageHeader
        title="Install HealthKiosk NG"
        description="Install once on Android, iPhone, iPad, or desktop stations. All seven care roles stay synchronized automatically."
      />

      {/* Platform Switcher */}
      <div className="inline-grid grid-cols-3 gap-1 rounded-xl border border-[#B7CCD3] bg-white p-1">
        {[
          { id: "android" as const, label: "Android", icon: Smartphone },
          { id: "ios" as const, label: "iPhone & iPad", icon: Smartphone },
          { id: "desktop" as const, label: "Desktop", icon: Monitor },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-clinical ${
              activeTab === tab.id
                ? "bg-[#0B5F73] text-white"
                : "text-[#263840] hover:text-[#0C1A21]"
            }`}
          >
            <tab.icon size={15} strokeWidth={1.6} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === "android" && (
        <div className="grid gap-5 md:grid-cols-2">
          <Card className="border-[#B7CCD3] bg-white shadow-none">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-medium text-[#0C1A21]">Android app package</h2>
                  <p className="mt-1 font-mono text-sm font-medium text-[#465A63]">
                    Android 7.0+ · {sizeMb} · v{release?.version || "1.1.0"}
                  </p>
                </div>
                <img
                  src="/icon-192.png"
                  alt="HealthKiosk NG icon"
                  className="h-11 w-11 rounded-lg border border-[#B7CCD3] bg-white p-1"
                />
              </div>

              <div className="space-y-3">
                {apkAvailable === true ? (
                  <Button asChild size="lg" className="h-11 w-full rounded-lg bg-[#0B5F73] text-sm font-medium text-white hover:bg-[#094D5E]">
                    <a href={apkHref} download="healthkiosk-ng.apk">
                      <Download className="mr-2 h-4 w-4" strokeWidth={1.6} />
                      Download Android App ({sizeMb})
                    </a>
                  </Button>
                ) : apkAvailable === null ? (
                  <Button disabled size="lg" className="h-11 w-full rounded-lg text-sm font-medium">
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Checking app package ({sizeMb})
                  </Button>
                ) : (
                  <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-4 text-sm leading-relaxed text-[#263840]">
                    <p className="font-medium text-[#0C1A21]">Direct installer unavailable on this host</p>
                    <p className="mt-1">
                      Install HealthKiosk NG directly from your browser menu to add the app to your Home Screen.
                    </p>
                  </div>
                )}

                {canInstallPwa && (
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => void handlePwaInstall()}
                    className="h-11 w-full rounded-lg border-[#B7CCD3] text-sm font-medium text-[#0C1A21]"
                  >
                    Install instant web app
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
            <CardContent className="space-y-4 p-6">
              <h3 className="text-base font-medium text-[#0C1A21]">Quick installation guide</h3>
              <ol className="space-y-3 text-sm text-[#263840]">
                <li className="flex gap-3">
                  <span className="pt-0.5 font-mono text-sm font-medium text-[#0B5F73]">01</span>
                  <span>Download the Android installer file and tap the completed notification.</span>
                </li>
                <li className="flex gap-3">
                  <span className="pt-0.5 font-mono text-sm font-medium text-[#0B5F73]">02</span>
                  <span>Allow one-time installation permission if your phone prompts you.</span>
                </li>
                <li className="flex gap-3">
                  <span className="pt-0.5 font-mono text-sm font-medium text-[#0B5F73]">03</span>
                  <span>Open HealthKiosk NG and sign in to your patient, doctor, or partner account.</span>
                </li>
              </ol>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "ios" && (
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <Card className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
            <CardContent className="space-y-4 p-6">
              <h2 className="text-lg font-medium text-[#0C1A21]">Install on iPhone and iPad</h2>
              <p className="text-sm leading-relaxed text-[#263840]">
                Add HealthKiosk NG via Safari for a full-screen Home Screen app with camera and microphone support for video visits. Native App Store release is planned alongside Apple TestFlight distribution.
              </p>

              <div className="space-y-2.5">
                <div className="flex items-start gap-3 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3">
                  <span className="pt-0.5 font-mono text-sm font-medium text-[#0B5F73]">01</span>
                  <div className="text-sm">
                    <p className="font-medium text-[#0C1A21]">Open in iOS Safari</p>
                    <p className="mt-0.5 text-sm text-[#465A63]">Visit this page using Safari on your iPhone or iPad.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3">
                  <span className="pt-0.5 font-mono text-sm font-medium text-[#0B5F73]">02</span>
                  <div className="text-sm">
                    <p className="flex items-center gap-1.5 font-medium text-[#0C1A21]">
                      Tap Share <Share size={14} strokeWidth={1.5} className="text-[#465A63]" />
                    </p>
                    <p className="mt-0.5 text-sm text-[#465A63]">Located in Safari&apos;s bottom bar on iPhone or top bar on iPad.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3">
                  <span className="pt-0.5 font-mono text-sm font-medium text-[#0B5F73]">03</span>
                  <div className="text-sm">
                    <p className="flex items-center gap-1.5 font-medium text-[#0C1A21]">
                      Tap Add to Home Screen <PlusSquare size={14} strokeWidth={1.6} className="text-[#0B5F73]" />
                    </p>
                    <p className="mt-0.5 text-sm text-[#465A63]">Confirm Add to launch HealthKiosk NG directly from your Home Screen.</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
            <CardContent className="space-y-3 p-6">
              <h3 className="text-base font-medium text-[#0C1A21]">Included on iPhone &amp; iPad</h3>
              <ul className="space-y-3 text-sm text-[#263840]">
                <li className="flex items-start gap-2.5">
                  <Check size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
                  <span>Full-screen standalone experience without browser address bars.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
                  <span>Camera and microphone support for live doctor video consultations.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
                  <span>Automatic updates every time you open the app on your phone.</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "desktop" && (
        <Card className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
          <CardContent className="space-y-4 p-6">
            <h2 className="text-lg font-medium text-[#0C1A21]">Desktop and Kiosk station install</h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#263840]">
              Physicians, pharmacies, laboratories, administrators, and kiosk stations on Chrome or Microsoft Edge can install HealthKiosk NG as a dedicated desktop window.
            </p>
            {canInstallPwa ? (
              <Button onClick={() => void handlePwaInstall()} className="h-10 rounded-lg bg-[#0B5F73] text-sm font-medium text-white hover:bg-[#094D5E]">
                <Download className="mr-2 h-4 w-4" strokeWidth={1.6} />
                Install desktop app
              </Button>
            ) : (
              <p className="inline-block rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] px-4 py-2.5 text-sm text-[#263840]">
                Click the Install icon in the right side of the Chrome or Edge address bar.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-medium text-[#0C1A21]">Supported workspaces</h2>
          <p className="text-sm text-[#465A63]">
            Sign in once to open the clinical workspace assigned to your account role.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SUPPORTED_ROLES.map((item) => (
            <Card key={item.role} className="rounded-xl border border-[#B7CCD3] bg-white p-4 shadow-none">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#0B5F73]">
                  <item.icon size={16} strokeWidth={1.6} />
                </div>
                <div>
                  <p className="text-sm font-medium text-[#0C1A21]">{item.role}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-[#465A63]">{item.desc}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DownloadApp;
