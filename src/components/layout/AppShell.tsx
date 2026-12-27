import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, WifiOff, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getNavigationForRole } from '@/config/navigation';
import { HealthKioskMark } from '@/components/TopNav';
import BottomNav from '@/components/BottomNav';
import NotificationBell from '@/components/NotificationBell';
import { cn } from '@/lib/utils';
import { unlockNotificationAudio } from '@/lib/notificationSound';

interface AppShellProps {
  children: React.ReactNode;
}

/**
 * Shared clinical application shell across all 7 roles.
 */
export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { user, profile, userRole, connectionDegraded, isSyncing, refreshProfile, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => unlockNotificationAudio(), []);

  const navConfig = getNavigationForRole(userRole);
  const allLinks = [...navConfig.primaryLinks, ...navConfig.secondaryLinks];
  const activeRoute = allLinks.find((item) =>
    item.matchExact
      ? location.pathname === item.path
      : location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)
  );

  const initials = (profile?.full_name || user?.email || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'U';

  const sidebarContent = (
    <div className="flex h-full min-h-0 flex-col bg-white pt-safe pb-safe lg:pt-0 lg:pb-0">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#B7CCD3] px-4">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            navigate('/dashboard');
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <HealthKioskMark className="h-6 w-6 shrink-0" />
          <div className="min-w-0">
            <span className="block truncate text-[16px] font-medium tracking-tight text-[#0C1A21]">
              HealthKiosk NG
            </span>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation drawer"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#465A63] hover:bg-[#DDECEF]/60 lg:hidden"
        >
          <X size={16} strokeWidth={1.6} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        <div className="px-2.5 pb-1.5">
          <p className="text-sm font-medium text-[#465A63]">
            {navConfig.workspaceTitle}
          </p>
        </div>

        <nav className="space-y-0.5" aria-label="Workspace">
          {navConfig.primaryLinks.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={Boolean(item.matchExact)}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-clinical',
                  isActive
                    ? 'bg-[#0B5F73] font-medium text-white'
                    : 'text-[#263840] hover:bg-[#DDECEF]/65 hover:text-[#0C1A21]'
                )
              }
            >
              <span className="flex w-5 shrink-0 items-center justify-center">
                <item.icon size={16} strokeWidth={1.6} />
              </span>
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-4 px-2.5 pb-1.5">
          <p className="text-sm font-medium text-[#465A63]">Account</p>
        </div>

        <nav className="space-y-0.5" aria-label="Account">
          {navConfig.secondaryLinks.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-clinical',
                  isActive
                    ? 'bg-[#0B5F73] font-medium text-white'
                    : 'text-[#263840] hover:bg-[#DDECEF]/65 hover:text-[#0C1A21]'
                )
              }
            >
              <span className="flex w-5 shrink-0 items-center justify-center">
                <item.icon size={16} strokeWidth={1.6} />
              </span>
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="mt-auto shrink-0 border-t border-[#B7CCD3] bg-white px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#DDECEF] text-sm font-medium text-[#0C1A21]">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium leading-tight text-[#0C1A21]">
              {profile?.full_name || 'Member'}
            </p>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium leading-tight text-[#465A63]">
                {navConfig.roleLabel}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-sm font-medium leading-tight text-[#0B5F73] hover:bg-[#DDECEF]/70 hover:text-[#0C1A21] transition-clinical"
              >
                <LogOut size={14} strokeWidth={1.6} />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-[#F4F8F9] text-[#263840]">
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0C1A21]/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 h-[100dvh] w-[min(272px,82vw)] border-r border-[#B7CCD3] bg-white shadow-2xl transition-transform duration-200 ease-out lg:w-64 lg:shadow-none lg:translate-x-0',
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {sidebarContent}
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-[#B7CCD3] bg-white pt-safe">
          <div className="flex h-14 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open workspace navigation"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B7CCD3] bg-white text-[#0C1A21] hover:bg-[#DDECEF]/60 lg:hidden"
            >
              <Menu size={18} strokeWidth={1.6} />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="truncate text-sm font-medium text-[#0C1A21]">
                {activeRoute?.label || navConfig.workspaceTitle}
              </span>
              <span className="hidden sm:inline-block text-[#465A63]">/</span>
              <span className="hidden sm:inline-block truncate text-sm font-medium text-[#465A63]">
                {navConfig.roleLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell userId={user?.id} />
          </div>
          </div>
        </header>

        <main
          className={cn(
            'flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8',
            ['/consultation', '/consult', '/consults'].includes(location.pathname)
              ? 'py-2.5 pb-20 lg:py-3 lg:pb-3'
              : 'py-5 pb-24 lg:pb-10'
          )}
        >
          {connectionDegraded && (
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#B7CCD3] bg-white px-3.5 py-2.5 text-sm text-[#263840]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <WifiOff size={15} strokeWidth={1.6} className="shrink-0 text-[#0B5F73]" />
                <span>
                  Connection is unstable. You are still signed in — some updates may be delayed.
                </span>
              </div>
              <button
                type="button"
                onClick={refreshProfile}
                disabled={isSyncing}
                className="shrink-0 rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-2.5 py-1 text-sm font-medium text-[#0B5F73] hover:bg-[#DDECEF] disabled:opacity-60"
              >
                {isSyncing ? 'Checking…' : 'Retry'}
              </button>
            </div>
          )}
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
};

export default AppShell;
