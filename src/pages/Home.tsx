import React from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  Download,
  Lock,
  ShieldCheck,
  Smartphone,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { getDashboardPathForRole } from "@/lib/roles";
import { ROLE_ENTRY_CARDS } from "@/config/navigation";
import { HealthKioskMark } from "@/components/TopNav";

const WORKFLOW_STEPS = [
  { code: "01", title: "Intake", text: "Vitals and symptoms" },
  { code: "02", title: "Consult", text: "Chat or video doctor" },
  { code: "03", title: "Fulfil", text: "Pharmacy, lab or rider" },
];

const TRUST_ITEMS = [
  { title: "Licence checked", icon: ShieldCheck },
  { title: "NDPA encrypted", icon: Lock },
  { title: "One record", icon: Clock },
  { title: "Web & mobile", icon: Smartphone },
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
      {/* Compact SaaS hero — no stock/AI photo, high contrast */}
      <section className="border-b border-[#083C47] bg-[#0B4F5E] text-white">
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          <div className="max-w-2xl space-y-4">
            <h1 className="text-[28px] font-medium leading-[1.12] tracking-[-0.02em] text-white sm:text-[40px]">
              See a Nigerian doctor, near you or online
            </h1>
            <p className="text-sm text-[#E4F2F5] sm:text-base">
              Vitals, consultations, prescriptions, and lab tests in one place.
            </p>
            <div className="flex items-center gap-2.5 pt-1">
              <Button
                size="default"
                onClick={() => navigate("/register", { state: { role: "Patient" } })}
                className="h-10 rounded-lg bg-white px-5 text-sm font-medium text-[#0B4F5E] hover:bg-[#DDECEF]"
              >
                Get started
                <ArrowRight className="ml-1.5 h-4 w-4" strokeWidth={1.6} />
              </Button>
              <Button
                size="default"
                variant="outline"
                onClick={() => navigate("/login")}
                className="h-10 rounded-lg border-white/40 bg-transparent px-5 text-sm font-medium text-white hover:bg-white/10 hover:text-white"
              >
                Sign in
              </Button>
            </div>
            <Link
              to="/download"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E4F2F5] hover:text-white hover:underline sm:text-sm"
            >
              <Download size={14} strokeWidth={1.6} />
              <span>Get the Android or iPhone app</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Role grid — 2 columns x 3 rows on mobile, 3 columns x 2 rows on desktop */}
      <section className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
        <div className="mb-3.5 flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-medium tracking-tight text-[#0C1A21] sm:text-xl">
            Choose your workspace
          </h2>
          <Link to="/pricing" className="text-xs font-medium text-[#0B5F73] hover:underline sm:text-sm">
            View prices
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5">
          <button
            type="button"
            onClick={() => navigate("/register", { state: { role: "Patient" } })}
            className="flex flex-col gap-2 rounded-xl border border-[#B7CCD3] bg-white p-3.5 text-left transition-clinical hover:border-[#0B5F73] sm:p-4"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DDECEF] text-[#0B5F73]">
              <User size={16} strokeWidth={1.7} />
            </span>
            <div>
              <span className="block text-sm font-medium text-[#0C1A21]">Patient</span>
              <span className="mt-0.5 block text-xs text-[#465A63]">Consult &amp; records</span>
            </div>
          </button>

          {ROLE_ENTRY_CARDS.map((item) => (
            <button
              key={item.role}
              type="button"
              onClick={() => navigate("/register", { state: { role: item.role } })}
              className="flex flex-col gap-2 rounded-xl border border-[#B7CCD3] bg-white p-3.5 text-left transition-clinical hover:border-[#0B5F73] sm:p-4"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4F8F9] text-[#0B5F73]">
                <item.icon size={16} strokeWidth={1.7} />
              </span>
              <div>
                <span className="block text-sm font-medium text-[#0C1A21]">{item.label}</span>
                <span className="mt-0.5 block text-xs text-[#465A63]">Join partner desk</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Compact 3-step strip + 2x2 trust pills */}
      <section className="border-t border-[#B7CCD3] bg-white">
        <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.code}
                className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3 text-left sm:p-4"
              >
                <span className="font-mono text-xs font-medium text-[#0B5F73]">{step.code}</span>
                <h3 className="mt-0.5 text-sm font-medium text-[#0C1A21]">{step.title}</h3>
                <p className="mt-0.5 text-xs text-[#465A63]">{step.text}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            {TRUST_ITEMS.map((item) => (
              <div
                key={item.title}
                className="flex items-center gap-2 rounded-lg border border-[#B7CCD3] bg-white px-3 py-2.5 text-xs font-medium text-[#263840] sm:text-sm"
              >
                <item.icon size={15} strokeWidth={1.6} className="shrink-0 text-[#0B5F73]" />
                <span className="truncate">{item.title}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Compact Footer */}
      <footer className="border-t border-[#B7CCD3] bg-[#F4F8F9]">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-[#465A63] sm:flex-row sm:items-center sm:px-6 sm:text-sm lg:px-8">
          <div className="flex items-center gap-2 text-[#0C1A21]">
            <HealthKioskMark className="h-5 w-5" />
            <span className="font-medium">HealthKiosk NG</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <Link to="/find-kiosk" className="hover:text-[#0B5F73]">Care stations</Link>
            <Link to="/pricing" className="hover:text-[#0B5F73]">Price list</Link>
            <Link to="/download" className="hover:text-[#0B5F73]">Mobile app</Link>
            <Link to="/privacy" className="hover:text-[#0B5F73]">Privacy</Link>
            <Link to="/terms" className="hover:text-[#0B5F73]">Terms</Link>
            <span>&copy; {new Date().getFullYear()} HealthKiosk NG</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Home;
