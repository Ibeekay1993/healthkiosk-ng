import React from "react";
import { Outlet, useLocation } from "react-router-dom";
import TopNav from "@/components/TopNav";
import AppShell from "@/components/layout/AppShell";
import { InstallAppPrompt } from "@/components/pwa/InstallAppPrompt";
import { useAuth } from "@/contexts/AuthContext";

const STANDALONE_AUTH_PATHS = new Set([
  "/login",
  "/register",
  "/admin-setup",
]);

const PUBLIC_OR_ONBOARDING_PATHS = new Set([
  "/",
  "/landing",
  "/login",
  "/register",
  "/admin-setup",
  "/onboarding",
  "/privacy",
  "/terms",
  "/download",
  "/install",
  "/apps",
]);

const Layout: React.FC = () => {
  const { user, profile } = useAuth();
  const location = useLocation();

  const isStandaloneAuth = STANDALONE_AUTH_PATHS.has(location.pathname);
  const isPublicOrOnboarding = PUBLIC_OR_ONBOARDING_PATHS.has(location.pathname);
  const useWorkspaceShell = Boolean(user && profile?.onboarding_completed && !isPublicOrOnboarding);

  if (useWorkspaceShell) {
    return (
      <>
        <AppShell>
          <Outlet />
        </AppShell>
        <InstallAppPrompt />
      </>
    );
  }

  if (isStandaloneAuth) {
    return (
      <main className="min-h-screen w-full overflow-x-clip bg-[#E6F0F2]">
        <Outlet />
      </main>
    );
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#F4F8F9]">
      <TopNav />
      <main className="w-full min-w-0">
        <Outlet />
      </main>
      <InstallAppPrompt />
    </div>
  );
};

export default Layout;
