import React from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Clock, Download, Lock, ShieldCheck, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { getDashboardPathForRole } from "@/lib/roles";
import { ROLE_ENTRY_CARDS } from "@/config/navigation";
import { HealthKioskMark } from "@/components/TopNav";
import { StatusBadge } from "@/components/clinical/StatusBadge";

const CARE_FLOW_STEPS = [
  {
    code: "01",
    title: "Structured intake",
    description: "Record vital signs and describe symptoms before entering a live physician queue.",
  },
  {
    code: "02",
    title: "Physician consultation",
    description: "Consult licensed Nigerian doctors by encrypted chat or video with shared session records.",
  },
  {
    code: "03",
    title: "Prescriptions and labs",
    description: "Route approved orders directly to verified neighborhood pharmacies, labs, and dispatch riders.",
  },
];

const SECURITY_PILLARS = [
  {
    title: "Credentialed clinicians",
    description: "Doctors, pharmacies, diagnostics labs, kiosks, and riders complete document review before activation.",
    icon: ShieldCheck,
  },
  {
    title: "NDPA privacy and RLS",
    description: "Row-level database isolation, encrypted sessions, and automated idle timeouts safeguard records.",
    icon: Lock,
  },
  {
    title: "Continuous care ledger",
    description: "Consult notes, prescriptions, lab orders, and kiosk vitals remain linked under one record trail.",
    icon: Clock,
  },
  {
    title: "Web, Android, and iOS",
    description: "Run all seven operational roles from Chrome, Safari Home Screen, or the Android APK.",
    icon: Smartphone,
  },
];

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, userRole, loading } = useAuth();

  if (!loading && user && profile?.onboarding_completed) {
    return <Navigate to={getDashboardPathForRole(userRole)} replace />;
  }

  if (!loading && user && profile && !profile.onboarding_completed) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <div className="bg-[#F4F8F9] text-[#263840]">
      {/* Hero Section: compact asymmetric split with high-contrast Care Record preview */}
      <section className="border-b border-[#B7CCD3] bg-[#F4F8F9]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-8 sm:px-6 md:py-11 lg:grid-cols-12 lg:gap-10 lg:px-8">
          <div className="space-y-4 lg:col-span-6">
            <div className="space-y-3">
              <p className="font-mono text-sm font-medium text-[#465A63]">
                Nigeria telehealth &amp; neighborhood care network
              </p>
              <h1 className="text-[32px] font-medium leading-[1.08] tracking-[-0.02em] text-[#0C1A21] sm:text-[40px] lg:text-[44px]">
                Clinical care and local health access across Nigeria
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-[#263840]">
                Connect patients with verified Nigerian physicians while coordinating prescriptions, diagnostic labs, physical health kiosks, and dispatch riders in one record workflow.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                size="default"
                onClick={() => navigate("/register", { state: { role: "Patient" } })}
                className="h-10 rounded-lg bg-[#0B5F73] px-5 text-sm font-medium text-white hover:bg-[#094e5e]"
              >
                Get started
                <ArrowRight className="ml-2 h-4 w-4" strokeWidth={1.6} />
              </Button>
              <Button
                size="default"
                variant="outline"
                onClick={() => navigate("/login")}
                className="h-10 rounded-lg border-[#B7CCD3] bg-white px-5 text-sm font-medium text-[#0B5F73] hover:bg-[#DDECEF]/60"
              >
                Sign in
              </Button>
            </div>

            <div>
              <Link
                to="/download"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#0B5F73] hover:underline transition-clinical"
              >
                <Download size={15} strokeWidth={1.6} className="text-[#0B5F73]" />
                <span>Install Android APK or iOS Web App for all roles</span>
              </Link>
            </div>
          </div>

          {/* Right-hand panel */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#B7CCD3] bg-[#DDECEF] p-3.5 sm:p-4">
              <div className="overflow-hidden rounded-xl border border-[#B7CCD3] bg-white shadow-[0_6px_20px_rgba(12,26,33,0.06)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B7CCD3] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-medium text-[#0C1A21]">Workflow preview</span>
                    <span className="text-sm font-medium text-[#465A63]">Triage &amp; physician consult</span>
                  </div>
                  <StatusBadge tone="active" label="Physician connected" />
                </div>

                <div className="space-y-3 p-4">
                  <div className="grid grid-cols-1 divide-y divide-[#B7CCD3] rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                    <div className="p-3">
                      <p className="text-sm font-medium text-[#465A63]">Blood pressure</p>
                      <p className="mt-0.5 font-mono text-base font-medium tabular-nums text-[#0C1A21]">
                        118/76 <span className="text-sm font-medium text-[#465A63]">mmHg</span>
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-medium text-[#465A63]">Temperature</p>
                      <p className="mt-0.5 font-mono text-base font-medium tabular-nums text-[#0C1A21]">
                        37.2 <span className="text-sm font-medium text-[#465A63]">&deg;C</span>
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-medium text-[#465A63]">SpO2</p>
                      <p className="mt-0.5 font-mono text-base font-medium tabular-nums text-[#0C1A21]">
                        98 <span className="text-sm font-medium text-[#465A63]">%</span>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-[#B7CCD3] bg-white p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-[#0C1A21]">Attending physician</span>
                      <span className="font-mono text-sm font-medium text-[#465A63]">Verified Clinical Network</span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#263840]">
                      Structured vitals, clinical triage summary, diagnostic lab orders, and oral prescriptions route directly to patient records.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#B7CCD3] pt-3 text-sm">
                    <div className="flex items-center gap-2 font-medium text-[#263840]">
                      <Check size={16} strokeWidth={1.5} className="text-[#465A63]" />
                      <span>Rx routed to verified pharmacy</span>
                    </div>
                    <span className="font-mono text-sm font-medium text-[#465A63]">Standard escrow settlement</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role Directory */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-medium tracking-tight text-[#0C1A21]">
              One system across every care role
            </h2>
            <p className="mt-1 text-sm text-[#263840]">
              Select your workspace role during sign-up to load the tools matched to your credentials.
            </p>
          </div>
          <Link
            to="/register"
            className="text-sm font-medium text-[#0B5F73] hover:underline"
          >
            Open partner onboarding
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            onClick={() => navigate("/register", { state: { role: "Patient" } })}
            className="flex flex-col justify-between rounded-xl border border-[#B7CCD3] bg-white p-5 text-left shadow-[0_2px_8px_rgba(12,26,33,0.05)] hover:border-[#0B5F73] transition-clinical"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-base font-medium text-[#0C1A21]">Patient</span>
                <StatusBadge tone="active" label="Instant access" />
              </div>
              <p className="text-sm leading-relaxed text-[#263840]">
                Log vitals, run symptom triage, consult doctors live, and track prescriptions or lab results.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#0B5F73]">
              Register as patient
              <ArrowRight size={14} strokeWidth={1.6} />
            </span>
          </button>

          {ROLE_ENTRY_CARDS.map((item) => (
            <button
              key={item.role}
              type="button"
              onClick={() => navigate("/register", { state: { role: item.role } })}
              className="flex flex-col justify-between rounded-xl border border-[#B7CCD3] bg-white p-5 text-left shadow-[0_2px_8px_rgba(12,26,33,0.05)] hover:border-[#0B5F73] transition-clinical"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <item.icon size={17} strokeWidth={1.6} className="text-[#465A63]" />
                  <span className="text-base font-medium text-[#0C1A21]">{item.label}</span>
                </div>
                <p className="text-sm leading-relaxed text-[#263840]">{item.summary}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#0B5F73]">
                Join workspace
                <ArrowRight size={14} strokeWidth={1.6} />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Care Workflow */}
      <section className="border-y border-[#B7CCD3] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-6 max-w-xl">
            <h2 className="text-2xl font-medium tracking-tight text-[#0C1A21]">
              How consultations and fulfillment move
            </h2>
            <p className="mt-1 text-sm text-[#263840]">
              Each stage hands structured context forward so clinicians and partners never re-enter patient details.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {CARE_FLOW_STEPS.map((step) => (
              <div key={step.code} className="space-y-2 rounded-xl border border-[#B7CCD3] bg-[#F4F8F9] p-5">
                <span className="font-mono text-sm font-medium text-[#0B5F73]">{step.code}</span>
                <h3 className="text-base font-medium text-[#0C1A21]">{step.title}</h3>
                <p className="text-sm leading-relaxed text-[#263840]">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Engineering Standards */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 max-w-xl">
          <h2 className="text-2xl font-medium tracking-tight text-[#0C1A21]">
            Built for clinical reliability
          </h2>
          <p className="mt-1 text-sm text-[#263840]">
            Security controls, verification gates, and low-bandwidth optimization across mobile and desktop.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SECURITY_PILLARS.map((item) => (
            <Card key={item.title} className="space-y-2.5 p-5">
              <item.icon size={18} strokeWidth={1.6} className="text-[#0B5F73]" />
              <h3 className="text-base font-medium text-[#0C1A21]">{item.title}</h3>
              <p className="text-sm leading-relaxed text-[#263840]">{item.description}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#B7CCD3] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-[#465A63] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 text-[#0C1A21]">
            <HealthKioskMark className="h-5 w-5" />
            <span className="font-medium">HealthKiosk NG</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <Link to="/find-kiosk" className="hover:text-[#0B5F73] transition-clinical">Care stations</Link>
            <Link to="/download" className="hover:text-[#0B5F73] transition-clinical">Mobile app</Link>
            <Link to="/privacy" className="hover:text-[#0B5F73] transition-clinical">Privacy policy</Link>
            <Link to="/terms" className="hover:text-[#0B5F73] transition-clinical">Terms</Link>
            <a href="tel:08081438128" className="font-mono hover:text-[#0B5F73] transition-clinical">
              Helpline 0808 143 8128
            </a>
            <span>&copy; {new Date().getFullYear()} HealthKiosk NG</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
