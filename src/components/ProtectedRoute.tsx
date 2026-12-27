import React from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate, useLocation } from "react-router-dom";
import { Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDashboardPathForRole, normalizeRole } from "@/lib/roles";

interface ProtectedRouteProps {
  children: JSX.Element;
  allowedRoles?: string[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { user, loading, isSyncing, profile, userRole, logout } = useAuth();
  const location = useLocation();

  if (loading || (user && !profile && isSyncing)) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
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
