import React, { useState, useRef, useEffect } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { PUBLIC_NAV_LINKS } from "@/config/navigation";
import {
  User,
  LogOut,
  ChevronDown,
  Menu,
  X,
  LayoutDashboard,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDeferredInstallPrompt } from "@/components/pwa/InstallAppPrompt";

export const HealthKioskMark: React.FC<{ className?: string }> = ({ className = "" }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <rect x="2" y="2" width="20" height="20" rx="5" className="fill-primary" />
    <path
      d="M12 7.25v9.5M7.25 12h9.5"
      stroke="white"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
);

const TopNav: React.FC = () => {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const handleInstallApp = async () => {
    const prompt = getDeferredInstallPrompt();
    if (prompt) {
      try {
        await prompt.prompt();
        await prompt.userChoice;
        return;
      } catch {
        // Fallback to installer guide
      }
    }
    navigate("/download");
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProfileDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleNavigate = (path: string) => {
    navigate(path);
    setIsMobileMenuOpen(false);
    setIsProfileDropdownOpen(false);
  };

  const handleSignOut = async () => {
    setIsProfileDropdownOpen(false);
    setIsMobileMenuOpen(false);
    await logout();
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#B7CCD3] bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            to={user ? "/dashboard" : "/"}
            className="flex items-center gap-2.5 text-[#0C1A21]"
          >
            <HealthKioskMark className="h-6 w-6 shrink-0" />
            <span className="text-[16px] font-medium tracking-tight">
              HealthKiosk NG
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
            {PUBLIC_NAV_LINKS.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`text-sm transition-clinical ${
                    active
                      ? "font-medium text-[#0B5F73]"
                      : "font-medium text-[#263840] hover:text-[#0B5F73]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {user && (
              <Link
                to="/dashboard"
                className="text-sm font-medium text-[#263840] hover:text-[#0B5F73] transition-clinical"
              >
                Workspace
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => handleNavigate("/download")}
            className="h-8 px-2.5 text-sm font-medium text-[#0B5F73]"
          >
            <Download className="mr-1.5 h-4 w-4" strokeWidth={1.6} />
            App
          </Button>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B7CCD3] bg-white text-[#263840] hover:bg-[#DDECEF]/60 transition-clinical"
          >
            {isMobileMenuOpen ? <X size={18} strokeWidth={1.6} /> : <Menu size={18} strokeWidth={1.6} />}
          </button>
        </div>

        <div className="hidden md:flex items-center gap-3">
          {user && profile ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsProfileDropdownOpen((prev) => !prev)}
                className="flex h-9 items-center gap-2 rounded-lg border border-[#B7CCD3] bg-white px-2.5 text-sm text-[#0C1A21] hover:bg-[#DDECEF]/50 transition-clinical"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0B5F73] text-xs font-medium text-white">
                  {(profile.full_name || "U").charAt(0).toUpperCase()}
                </span>
                <span className="text-sm font-medium">
                  {profile.full_name?.split(" ")[0] ?? "Account"}
                </span>
                <ChevronDown size={14} className="text-[#465A63]" />
              </button>

              {isProfileDropdownOpen && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-[#B7CCD3] bg-white p-1.5 shadow-[0_8px_24px_rgba(12,26,33,0.10)]">
                  <button
                    type="button"
                    onClick={() => handleNavigate("/dashboard")}
                    className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-foreground hover:bg-muted transition-clinical"
                  >
                    <LayoutDashboard size={16} strokeWidth={1.5} className="text-muted-foreground" />
                    <span>Open workspace</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate("/profile")}
                    className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-foreground hover:bg-muted transition-clinical"
                  >
                    <User size={16} strokeWidth={1.5} className="text-muted-foreground" />
                    <span>Profile</span>
                  </button>
                  <div className="my-1 border-t border-border" />
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-destructive hover:bg-[#F4F8F9] transition-clinical"
                  >
                    <LogOut size={16} strokeWidth={1.5} />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-1.5 text-sm font-medium text-[#263840] hover:text-[#0B5F73] transition-clinical"
              >
                Sign in
              </Link>
              <Button
                size="sm"
                onClick={() => handleNavigate("/register")}
                className="h-9 rounded-lg bg-[#0B5F73] px-4 text-sm font-medium text-white hover:bg-[#094e5e]"
              >
                Get started
              </Button>
            </>
          )}
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="border-t border-border bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {PUBLIC_NAV_LINKS.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNavigate(item.path)}
                className="flex h-10 items-center gap-2.5 rounded-lg px-2 text-sm text-foreground hover:bg-muted"
              >
                <item.icon size={16} strokeWidth={1.5} className="text-muted-foreground" />
                <span>{item.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => void handleInstallApp()}
              className="flex h-10 items-center gap-2.5 rounded-lg px-2 text-sm text-foreground hover:bg-muted"
            >
              <Download size={16} strokeWidth={1.5} className="text-muted-foreground" />
              <span>Install mobile app</span>
            </button>
            <div className="my-2 border-t border-border" />
            {user ? (
              <>
                <Button size="sm" onClick={() => handleNavigate("/dashboard")} className="w-full justify-center">
                  Open workspace
                </Button>
                <Button size="sm" variant="outline" onClick={() => void handleSignOut()} className="w-full justify-center">
                  Sign out
                </Button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" variant="outline" onClick={() => handleNavigate("/login")}>
                  Sign in
                </Button>
                <Button size="sm" onClick={() => handleNavigate("/register")}>
                  Get started
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default TopNav;
