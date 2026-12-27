import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import type { UserRole } from "@/types";
import { isSelfRegistrableRole } from "@/lib/roles";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Eye,
  EyeOff,
  FlaskConical,
  Stethoscope,
  Truck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { HealthKioskMark } from "@/components/TopNav";

type AccountTrack = "care" | "service";

interface RoleOption {
  value: UserRole;
  label: string;
  description: string;
  icon: React.ElementType;
}

const PATIENT_ROLE: RoleOption = {
  value: "Patient",
  label: "Patient",
  description: "Book doctor visits and track your health",
  icon: User,
};

const PROVIDER_ROLES: RoleOption[] = [
  {
    value: "Doctor",
    label: "Doctor",
    description: "Consult patients and issue prescriptions",
    icon: Stethoscope,
  },
  {
    value: "Health Kiosk Partner",
    label: "Kiosk partner",
    description: "Record walk-in vitals at your station",
    icon: Briefcase,
  },
  {
    value: "Pharmacy Partner",
    label: "Pharmacy",
    description: "Receive and dispense prescriptions",
    icon: Building2,
  },
  {
    value: "Laboratory Partner",
    label: "Lab partner",
    description: "Process lab orders and share results",
    icon: FlaskConical,
  },
  {
    value: "Delivery Rider",
    label: "Rider",
    description: "Pick up and deliver fulfilled orders",
    icon: Truck,
  },
];

const ALL_ROLES: RoleOption[] = [PATIENT_ROLE, ...PROVIDER_ROLES];

const Register: React.FC = () => {
  const { register } = useAuth();
  const location = useLocation();

  const initialRoleRaw = location.state?.role;
  const resolvedInitialRole: UserRole =
    typeof initialRoleRaw === "string" && isSelfRegistrableRole(initialRoleRaw)
      ? initialRoleRaw
      : "Patient";

  const [step, setStep] = useState<1 | 2>(1);
  const [track, setTrack] = useState<AccountTrack>(
    resolvedInitialRole === "Patient" ? "care" : "service",
  );
  const [role, setRole] = useState<UserRole>(resolvedInitialRole);
  const [providerRole, setProviderRole] = useState<UserRole | null>(
    resolvedInitialRole === "Patient" ? null : resolvedInitialRole,
  );
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const incoming = location.state?.role;
    if (typeof incoming === "string" && isSelfRegistrableRole(incoming)) {
      if (incoming === "Patient") {
        setTrack("care");
        setRole("Patient");
      } else {
        setTrack("service");
        setProviderRole(incoming);
        setRole(incoming);
      }
    }
  }, [location.state]);

  const handleSelectTrack = (nextTrack: AccountTrack) => {
    setError(null);
    setTrack(nextTrack);
    if (nextTrack === "care") {
      setRole("Patient");
    } else if (providerRole) {
      setRole(providerRole);
    }
  };

  const handleSelectProviderRole = (nextRole: UserRole) => {
    setError(null);
    setProviderRole(nextRole);
    setRole(nextRole);
  };

  const activeRole: UserRole | null = track === "care" ? "Patient" : providerRole;
  const selectedRoleOption = activeRole
    ? ALL_ROLES.find((item) => item.value === activeRole) || PATIENT_ROLE
    : null;

  const handleNextStep = () => {
    if (!activeRole) {
      setError("Choose a service role to continue.");
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setError("Enter both your first name and last name to continue.");
      return;
    }
    setRole(activeRole);
    setError(null);
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      handleNextStep();
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await register(firstName.trim(), lastName.trim(), email.trim(), password, role);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred during registration.";
      setError(message);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#E6F0F2] px-4 py-4 text-[#263840]">
      <div className="w-full max-w-[500px] space-y-4 rounded-2xl border border-[#B7CCD3] bg-white p-5 shadow-[0_8px_24px_rgba(12,26,33,0.10)] sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 text-[#0C1A21] hover:text-[#0B5F73] transition-clinical">
            <HealthKioskMark className="h-5 w-5" />
            <span className="text-sm font-medium">HealthKiosk NG</span>
          </Link>
          <span className="text-sm font-medium text-[#465A63]">
            Step {step} of 2
          </span>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl font-medium tracking-tight text-[#0C1A21]">
            Create an account
          </h1>
          <p className="text-sm text-[#465A63]">
            {step === 1 ? "Select an option to get started." : "Enter your email and password."}
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          {step === 1 ? (
            <>
              {/* Segmented track switcher: shows either Patient OR Service roles, never both */}
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#B7CCD3] bg-[#F4F8F9] p-1">
                <button
                  type="button"
                  aria-pressed={track === "care"}
                  onClick={() => handleSelectTrack("care")}
                  className={`flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-clinical ${
                    track === "care"
                      ? "bg-[#0B5F73] text-white shadow-xs"
                      : "text-[#263840] hover:text-[#0C1A21]"
                  }`}
                >
                  <User size={16} strokeWidth={1.6} />
                  <span>I need care</span>
                </button>
                <button
                  type="button"
                  aria-pressed={track === "service"}
                  onClick={() => handleSelectTrack("service")}
                  className={`flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-clinical ${
                    track === "service"
                      ? "bg-[#0B5F73] text-white shadow-xs"
                      : "text-[#263840] hover:text-[#0C1A21]"
                  }`}
                >
                  <Stethoscope size={16} strokeWidth={1.6} />
                  <span>I provide a service</span>
                </button>
              </div>

              {track === "care" ? (
                <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] px-3.5 py-2.5 text-sm text-[#0C1A21]">
                  <span className="font-medium">Patient account</span>
                  <span className="text-[#465A63]"> — {PATIENT_ROLE.description}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <span className="block text-sm font-medium text-[#0C1A21]">
                    Select your service role
                  </span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {PROVIDER_ROLES.map((opt) => {
                      const selected = providerRole === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleSelectProviderRole(opt.value)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs sm:text-sm transition-clinical ${
                            selected
                              ? "border-[#0B5F73] bg-[#0B5F73] font-medium text-white shadow-xs"
                              : "border-[#6F8A94] bg-white font-medium text-[#263840] hover:border-[#0B5F73] hover:text-[#0C1A21]"
                          }`}
                        >
                          <opt.icon size={15} strokeWidth={1.6} className="shrink-0" />
                          <span className="truncate">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {selectedRoleOption && (
                    <p className="text-xs font-medium text-[#465A63]">
                      {selectedRoleOption.label}: {selectedRoleOption.description}
                    </p>
                  )}
                </div>
              )}

              {activeRole && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label htmlFor="reg-first" className="block text-sm font-medium text-[#0C1A21]">
                        First name
                      </label>
                      <Input
                        id="reg-first"
                        name="given-name"
                        type="text"
                        autoComplete="given-name"
                        value={firstName}
                        onChange={(e) => {
                          setFirstName(e.target.value);
                          if (error) setError(null);
                        }}
                        className="h-10 rounded-lg text-sm"
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="reg-last" className="block text-sm font-medium text-[#0C1A21]">
                        Last name
                      </label>
                      <Input
                        id="reg-last"
                        name="family-name"
                        type="text"
                        autoComplete="family-name"
                        value={lastName}
                        onChange={(e) => {
                          setLastName(e.target.value);
                          if (error) setError(null);
                        }}
                        className="h-10 rounded-lg text-sm"
                        required
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="flex items-start gap-2.5 rounded-lg border border-[#B7CCD3] border-l-2 border-l-[#B42318] bg-[#F4F8F9] p-3 text-sm text-[#0C1A21]">
                      <AlertCircle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
                      <span>{error}</span>
                    </div>
                  )}

                  <Button
                    type="button"
                    onClick={handleNextStep}
                    className="h-10 w-full rounded-lg bg-[#0B5F73] text-sm font-medium text-white hover:bg-[#094e5e]"
                  >
                    Next
                    <ArrowRight className="ml-2 h-4 w-4" strokeWidth={1.6} />
                  </Button>
                </>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] px-3 py-2 text-sm">
                <div className="flex items-center gap-2 font-medium text-[#0C1A21]">
                  {selectedRoleOption && (
                    <selectedRoleOption.icon size={15} strokeWidth={1.6} className="text-[#0B5F73]" />
                  )}
                  <span>
                    {firstName.trim()} {lastName.trim()} · {selectedRoleOption?.label || role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                  className="font-medium text-[#0B5F73] hover:underline"
                >
                  Change
                </button>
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
                <div className="relative">
                  <Input
                    id="reg-password"
                    name="new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password (8+ characters)"
                    className="h-10 rounded-lg pr-10 text-sm"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    tabIndex={-1}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-[#465A63] hover:text-[#0C1A21]"
                  >
                    {showPassword ? <EyeOff size={16} strokeWidth={1.6} /> : <Eye size={16} strokeWidth={1.6} />}
                  </button>
                </div>
              </div>

              <p className="text-sm leading-snug text-[#465A63]">
                By registering, you agree to our{" "}
                <Link to="/terms" className="font-medium text-[#0B5F73] underline-offset-2 hover:underline">
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link to="/privacy" className="font-medium text-[#0B5F73] underline-offset-2 hover:underline">
                  Privacy Policy
                </Link>.
              </p>

              {error && (
                <div className="flex items-start gap-2.5 rounded-lg border border-[#B7CCD3] border-l-2 border-l-[#B42318] bg-[#F4F8F9] p-3 text-sm text-[#0C1A21]">
                  <AlertCircle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                  className="h-10 flex-1 rounded-lg border-[#6F8A94] text-sm font-medium text-[#263840]"
                >
                  <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.6} />
                  Back
                </Button>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="h-10 flex-[2] rounded-lg bg-[#0B5F73] text-sm font-medium text-white hover:bg-[#094e5e]"
                >
                  {isLoading ? (
                    <>
                      <AppSpinner className="mr-2" />
                      Creating account
                    </>
                  ) : (
                    "Create account"
                  )}
                </Button>
              </div>
            </>
          )}
        </form>

        <Link
          to="/login"
          className="flex items-center justify-between border-t border-[#B7CCD3] pt-3.5 text-sm text-[#465A63] hover:text-[#0C1A21] transition-clinical"
        >
          <span>Already registered?</span>
          <span className="font-semibold text-[#0B5F73]">Sign in</span>
        </Link>
      </div>
    </div>
  );
};

export default Register;
