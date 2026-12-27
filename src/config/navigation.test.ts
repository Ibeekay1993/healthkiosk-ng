import { describe, expect, it } from 'vitest';
import { getNavigationForRole, ROLE_NAVIGATION } from '@/config/navigation';
import type { UserRole } from '@/types';

const ALL_ROLES: UserRole[] = [
  'Patient',
  'Doctor',
  'Pharmacy Partner',
  'Laboratory Partner',
  'Health Kiosk Partner',
  'Delivery Rider',
  'Admin',
];

describe('role navigation configuration', () => {
  it('defines workspace navigation for all 7 roles', () => {
    for (const role of ALL_ROLES) {
      const config = getNavigationForRole(role);
      expect(config.role).toBe(role);
      expect(config.primaryLinks.length).toBeGreaterThanOrEqual(4);
      expect(config.secondaryLinks.some((link) => link.path === '/profile')).toBe(true);
      expect(config.secondaryLinks.some((link) => link.path === '/download')).toBe(true);
    }
  });

  it('provides mobile bottom tabs for all 6 operational roles and omits them for Admin', () => {
    for (const role of ALL_ROLES) {
      const config = ROLE_NAVIGATION[role];
      if (role === 'Admin') {
        expect(config.mobileTabs).toHaveLength(0);
      } else {
        expect(config.mobileTabs.length).toBe(5);
      }
    }
  });
});
