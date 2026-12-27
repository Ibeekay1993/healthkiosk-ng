import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { UserRole } from "@/types";
import { isSelfRegistrableRole } from "@/lib/roles";
import {
  AlertCircle,
  Briefcase,
  Building2,
  FlaskConical,
  Loader2,
  Stethoscope,
  Truck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HealthKioskMark } from "@/components/TopNav";

const ROLE_OPTIONS: { value: UserRole; label: string; icon: React.ElementType }[] = [
  { value: "Patient", label: "Patient", icon: User },
  { value: "Doctor", label: "Doctor", icon: Stethoscope },
  { value: "Health Kiosk Partner", label: "Kiosk", icon: Briefcase },
  { value: "Pharmacy Partner", label: "Pharmacy", icon: Building2 },
  { value: "Laboratory Partner", label: "Lab", icon: FlaskConical },
  { value: "Delivery Rider", label: "Rider", icon: Truck },
];

const Register: React.FC = () => {
  const { register } = useAuth();
  const location = useLocation();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const initialRole = location.state?.role;
  const [role, setRole] = useState<UserRole>(
    typeof initialRole === "string" && isSelfRegistrableRole(initialRole) ? initialRole : "Patient"
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof location.state?.role === "string" && isSelfRegistrableRole(location.state.role)) {
      setRole(location.state.role);
    }
  }, [location.state]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      await register(firstName, lastName, email, password, role);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred during registration.";
      setError(message);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full items-start justify-center bg-[#E6F0F2] px-4 py-6 text-[#263840] sm:items-center sm:p-6">
      <div className="w-full max-w-[520px] space-y-5 rounded-2xl border border-[#B7CCD3] bg-white p-6 shadow-[0_8px_24px_rgba(12,26,33,0.10)] sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 text-[#0C1A21] hover:text-[#0B5F73] transition-clinical">
            <HealthKioskMark className="h-5 w-5" />
            <span className="text-sm font-medium">HealthKiosk NG</span>
          </Link>
          <Link to="/login" className="text-sm font-medium text-[#0B5F73] hover:underline">
            Sign in
          </Link>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-medium tracking-tight text-[#0C1A21]">
            Create an account
          </h1>
          <p className="text-sm text-[#465A63]">
            Select your role to start onboarding.
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <span className="block text-sm font-medium text-[#0C1A21]">Account role</span>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {ROLE_OPTIONS.map((opt) => {
                const selected = role === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setRole(opt.value)}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-center transition-clinical ${
                      selected
                        ? "border-[#0B5F73] bg-[#0B5F73] font-medium text-white shadow-xs"
                        : "border-[#6F8A94] bg-white text-[#263840] hover:border-[#0B5F73] hover:text-[#0C1A21]"
                    }`}
                  >
                    <opt.icon size={16} strokeWidth={1.6} />
                    <span className="text-xs leading-none">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="reg-first" className="block text-sm font-medium text-[#0C1A21]">
                First name
              </label>
              <Input
                id="reg-first"
                name="given-name"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="First name"
                className="h-10 rounded-lg text-sm"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="reg-last" className="block text-sm font-medium text-[#0C1A21]">
                Last name
              </label>
              <Input
                id="reg-last"
                name="family-name"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Last name"
                className="h-10 rounded-lg text-sm"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="block text-sm font-medium text-[#0C1A21]">
              Email address
            </label>
            <Input
              id="reg-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="h-10 rounded-lg text-sm"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="block text-sm font-medium text-[#0C1A21]">
              Password
            </label>
            <Input
              id="reg-password"
              name="new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="h-10 rounded-lg text-sm"
              required
            />
          </div>

          <p className="text-sm leading-relaxed text-[#465A63]">
            By registering, you agree to our{" "}
            <Link to="/terms" className="font-medium text-[#0B5F73] underline-offset-2 hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link to="/privacy" className="font-medium text-[#0B5F73] underline-offset-2 hover:underline">
              Privacy Policy
            </Link>{" "}
            covering NDPA 2023 clinical record and AI triage processing.
          </p>

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">
              <AlertCircle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-current" />
              <span>{error}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={isLoading}
            className="h-10 w-full rounded-lg bg-[#0B5F73] text-sm font-medium text-white hover:bg-[#094e5e]"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating account
              </>
            ) : (
              "Create account"
            )}
          </Button>
        </form>

        <div className="flex items-center justify-between border-t border-[#B7CCD3] pt-4 text-sm text-[#465A63]">
          <span>Already registered?</span>
          <Link to="/login" className="font-medium text-[#0B5F73] hover:underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
