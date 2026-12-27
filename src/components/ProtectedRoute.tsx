import React from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate, useLocation } from "react-router-dom";
import { ShieldAlert, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/AppSpinner";
import { getDashboardPathForRole, normalizeRole } from "@/lib/roles";

interface ProtectedRouteProps {
  children: JSX.Element;
  allowedRoles?: string[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const {
    user,
    loading,
    isSyncing,
    profile,
    profileError,
    userRole,
    logout,
    refreshProfile,
  } = useAuth();
  const location = useLocation();

  if (loading || (user && !profile && isSyncing)) {
    return <PageLoader fullScreen />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const normalizedStatus = (profile?.status || "").trim().toLowerCase();
  if (normalizedStatus === "rejected" || normalizedStatus === "suspended") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-md space-y-4 rounded-xl border border-[#B7CCD3] bg-card p-6 text-center shadow-xs sm:p-8">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#263840]">
            <ShieldAlert size={18} strokeWidth={1.5} />
          </div>
          <h1 className="text-xl font-medium text-foreground">Account access restricted</h1>
          <p className="text-sm text-secondary-foreground">
            Your account status is currently <strong className="capitalize">{normalizedStatus}</strong>. Contact HealthKiosk NG support for verification assistance.
          </p>
          <Button onClick={() => void logout()} className="h-10 w-full">
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  if (!profile) {
    if (profileError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
          <div className="w-full max-w-md space-y-4 rounded-xl border border-[#B7CCD3] bg-card p-6 text-center shadow-xs sm:p-8">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#0B5F73]">
              <WifiOff size={18} strokeWidth={1.6} />
            </div>
            <h1 className="text-xl font-medium text-foreground">Connection interrupted</h1>
            <p className="text-sm text-secondary-foreground">
              You are still signed in, but we could not load your account details right now. Check your network and try again.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button onClick={refreshProfile} className="h-10 flex-1">
                Try again
              </Button>
              <Button
                variant="outline"
                onClick={() => void logout()}
                className="h-10 flex-1"
              >
                Sign out
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return <Navigate to="/onboarding" state={{ from: location }} replace />;
  }

  if (!profile.onboarding_completed) {
    if (
      location.pathname.startsWith("/onboarding") ||
      location.pathname.startsWith("/profile") ||
      location.pathname.startsWith("/download")
    ) {
      return children;
    }
    return <Navigate to="/onboarding" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const resolvedRole = normalizeRole(userRole);
    if (!allowedRoles.includes(resolvedRole)) {
      return <Navigate to={getDashboardPathForRole(resolvedRole)} replace />;
    }
  }

  return children;
};

export default ProtectedRoute;
