import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { getNavigationForRole } from '@/config/navigation';

const BottomNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { userRole } = useAuth();

  if (userRole === 'Admin') {
    return null;
  }

  const navItems = getNavigationForRole(userRole).mobileTabs;
  if (navItems.length === 0) return null;

  return (
    <nav
      aria-label="Mobile workspace"
      className="fixed bottom-0 left-0 right-0 z-40 flex h-16 w-full items-stretch border-t border-border bg-white/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {navItems.map((item) => {
        const isActive = item.matchExact
          ? location.pathname === item.path
          : location.pathname === item.path ||
            (item.path !== '/' && location.pathname.startsWith(item.path));

        return (
          <button
            key={item.path}
            type="button"
            onClick={() => navigate(item.path)}
            className={`relative flex flex-1 flex-col items-center justify-center gap-1 transition-clinical ${
              isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {isActive && (
              <span className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-b bg-primary" />
            )}
            <item.icon size={18} strokeWidth={isActive ? 2 : 1.5} />
            <span className="text-[11px] font-medium leading-none">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

export default BottomNav;
