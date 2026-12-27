import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { HealthKioskMark } from "@/components/TopNav";

const Login: React.FC = () => {
  const { login, globalNotification } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      if (resetMode) {
        const cleanEmail = email.trim();
        if (!cleanEmail) {
          throw new Error("Enter your email address to reset your password.");
        }
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/login`,
        });
        if (resetError) throw resetError;
        setInfoMessage("Password reset link sent if an account exists for that email.");
        setIsLoading(false);
        return;
      }

      await login(email, password);
    } catch (err: unknown) {
      const raw =
        err instanceof Error
          ? err.message
          : "Unable to sign in. Check your email and password.";
      const message = /failed to fetch|networkerror|load failed/i.test(raw)
        ? "Could not reach the server. Check your mobile data or Wi-Fi and try again."
        : raw;
      setError(message);
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#E6F0F2] px-4 py-4 text-[#263840]">
      <div className="w-full max-w-[420px] rounded-2xl border border-[#B7CCD3] bg-white p-7 shadow-[0_8px_24px_rgba(12,26,33,0.10)] sm:p-9">
        <div className="mb-7 text-center">
          <Link
            to="/"
            aria-label="HealthKiosk NG Home"
            className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl border border-[#B7CCD3] bg-white p-2 shadow-xs hover:border-[#0B5F73] transition-clinical"
          >
            <HealthKioskMark className="h-full w-full" />
          </Link>
          <h1 className="text-xl font-semibold tracking-tight text-[#0C1A21]">
            HealthKiosk <span className="text-[#0B5F73]">NG</span>
          </h1>
          <p className="mt-1 text-sm font-medium text-[#465A63]">
            {resetMode ? "Reset account password" : "Telehealth & Clinical Portal"}
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-sm font-medium text-[#0C1A21]">
              Email address
            </label>
            <Input
              id="login-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint={resetMode ? "send" : "next"}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@clinic.ng"
              className="h-11 rounded-lg text-base sm:text-sm"
              required
            />
          </div>

          {!resetMode && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="login-password" className="text-sm font-medium text-[#0C1A21]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setInfoMessage(null);
                    setResetMode(true);
                  }}
                  className="text-sm font-medium text-[#0B5F73] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Input
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-11 rounded-lg pr-11 text-base sm:text-sm"
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[#465A63] hover:text-[#0C1A21]"
                >
                  {showPassword ? <EyeOff size={16} strokeWidth={1.6} /> : <Eye size={16} strokeWidth={1.6} />}
                </button>
              </div>
            </div>
          )}

          {(error || globalNotification?.type === "warning" || globalNotification?.type === "error") && (
            <div className="flex items-start gap-2 rounded-lg border border-[#B7CCD3] border-l-2 border-l-[#B42318] bg-[#F4F8F9] p-3 text-sm text-[#0C1A21]">
              <AlertCircle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
              <span>{error || globalNotification?.message}</span>
            </div>
          )}

          {(infoMessage || globalNotification?.type === "info") && (
            <div className="flex items-start gap-2 rounded-lg border border-[#B7CCD3] bg-[#DDECEF]/60 p-3 text-sm text-[#0C1A21]">
              <CheckCircle2 size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
              <span>{infoMessage || globalNotification?.message}</span>
            </div>
          )}

          <div className="pt-1">
            <Button
              type="submit"
              disabled={isLoading}
              className="h-11 w-full rounded-lg bg-[#0B5F73] text-sm font-medium text-white hover:bg-[#094e5e]"
            >
              {isLoading ? (
                <>
                  <AppSpinner className="mr-2" />
                  {resetMode ? "Sending link" : "Signing in"}
                </>
              ) : resetMode ? (
                "Send reset link"
              ) : (
                "Sign in"
              )}
            </Button>
          </div>

          {resetMode && (
            <button
              type="button"
              onClick={() => {
                setResetMode(false);
                setError(null);
                setInfoMessage(null);
              }}
              className="block w-full text-center text-sm font-medium text-[#0B5F73] hover:underline"
            >
              Back to sign in
            </button>
          )}
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-t border-[#B7CCD3] pt-4 text-sm text-[#465A63]">
          <Link to="/register" className="font-medium text-[#0B5F73] hover:underline">
            Create account
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/privacy" className="hover:text-[#0C1A21]">
            Privacy Policy
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/terms" className="hover:text-[#0C1A21]">
            Terms
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
