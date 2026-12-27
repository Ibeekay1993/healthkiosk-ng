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

  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsProfileDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isMobileMenuOpen]);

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
    <>
      <header className="sticky top-0 z-40 w-full border-b border-[#B7CCD3] bg-white pt-safe">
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
      </header>

      {/* Mobile slide-over side drawer */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0C1A21]/40 backdrop-blur-[2px] md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Mobile navigation"
        className={`fixed inset-y-0 right-0 z-50 flex h-[100dvh] w-[min(288px,84vw)] flex-col border-l border-[#B7CCD3] bg-white shadow-2xl pt-safe pb-safe transition-transform duration-200 ease-out md:hidden ${
          isMobileMenuOpen ? "translate-x-0" : "translate-x-full pointer-events-none"
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#B7CCD3] px-4">
          <span className="flex items-center gap-2 text-[#0C1A21]">
            <HealthKioskMark className="h-6 w-6 shrink-0" />
            <span className="text-[15px] font-medium tracking-tight">HealthKiosk NG</span>
          </span>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B7CCD3] text-[#465A63] hover:bg-[#DDECEF]/60"
          >
            <X size={17} strokeWidth={1.6} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-2.5 pb-2 text-xs font-medium text-[#465A63]">Explore</p>
          <div className="space-y-1">
            {PUBLIC_NAV_LINKS.map((item) => {
              const active = location.pathname === item.path;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNavigate(item.path)}
                  className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm transition-clinical ${
                    active
                      ? "bg-[#0B5F73] font-medium text-white"
                      : "text-[#263840] hover:bg-[#DDECEF]/65 hover:text-[#0C1A21]"
                  }`}
                >
                  <item.icon size={17} strokeWidth={1.6} className={active ? "text-white" : "text-[#465A63]"} />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => void handleInstallApp()}
              className="flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm text-[#263840] hover:bg-[#DDECEF]/65 hover:text-[#0C1A21] transition-clinical"
            >
              <Download size={17} strokeWidth={1.6} className="text-[#465A63]" />
              <span>Install mobile app</span>
            </button>
          </div>
        </nav>

        <div className="shrink-0 border-t border-[#B7CCD3] bg-[#F4F8F9] p-4">
          {user ? (
            <div className="space-y-2">
              <Button size="default" onClick={() => handleNavigate("/dashboard")} className="h-10 w-full justify-center bg-[#0B5F73] text-white hover:bg-[#094e5e]">
                Open workspace
              </Button>
              <Button size="default" variant="outline" onClick={() => void handleSignOut()} className="h-10 w-full justify-center border-[#B7CCD3] bg-white">
                Sign out
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <Button size="default" variant="outline" onClick={() => handleNavigate("/login")} className="h-10 border-[#B7CCD3] bg-white">
                Sign in
              </Button>
              <Button size="default" onClick={() => handleNavigate("/register")} className="h-10 bg-[#0B5F73] text-white hover:bg-[#094e5e]">
                Get started
              </Button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default TopNav;
