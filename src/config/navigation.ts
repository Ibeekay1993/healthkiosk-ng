import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  Building2,
  Calendar,
  CheckSquare,
  ClipboardList,
  DollarSign,
  Download,
  FileText,
  FlaskConical,
  Home,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Package,
  Pill,
  Settings,
  Shield,
  Stethoscope,
  Truck,
  User,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import type { UserRole } from '@/types';

export interface NavLinkItem {
  label: string;
  path: string;
  icon: LucideIcon;
  matchExact?: boolean;
}

export interface RoleNavigationConfig {
  role: UserRole;
  workspaceTitle: string;
  roleLabel: string;
  primaryLinks: NavLinkItem[];
  secondaryLinks: NavLinkItem[];
  mobileTabs: NavLinkItem[];
}

const SHARED_ACCOUNT_LINKS: NavLinkItem[] = [
  { label: 'Plans & HMO', path: '/subscription', icon: Shield },
  { label: 'Profile', path: '/profile', icon: User },
  { label: 'Mobile app', path: '/download', icon: Download },
];

export const ROLE_NAVIGATION: Record<UserRole, RoleNavigationConfig> = {
  Patient: {
    role: 'Patient',
    workspaceTitle: 'Patient care',
    roleLabel: 'Patient',
    primaryLinks: [
      { label: 'Overview', path: '/dashboards/patient', icon: LayoutDashboard, matchExact: true },
      { label: 'AI triage', path: '/chat', icon: MessageSquare },
      { label: 'Consultation', path: '/consultation', icon: Video },
      { label: 'Appointments', path: '/appointments', icon: Calendar },
      { label: 'Prescriptions', path: '/prescriptions', icon: Pill },
      { label: 'Health records', path: '/reports', icon: FileText },
      { label: 'Find kiosks', path: '/find-kiosk', icon: MapPin },
    ],
    secondaryLinks: SHARED_ACCOUNT_LINKS,
    mobileTabs: [
      { label: 'Home', path: '/dashboards/patient', icon: LayoutDashboard, matchExact: true },
      { label: 'Consult', path: '/chat', icon: MessageSquare },
      { label: 'Bookings', path: '/appointments', icon: Calendar },
      { label: 'Rx', path: '/prescriptions', icon: Pill },
      { label: 'Profile', path: '/profile', icon: User },
    ],
  },
  Doctor: {
    role: 'Doctor',
    workspaceTitle: 'Doctor practice',
    roleLabel: 'Doctor',
    primaryLinks: [
      { label: 'Queue & active', path: '/dashboards/doctor', icon: LayoutDashboard, matchExact: true },
      { label: 'Consult room', path: '/consultation', icon: Stethoscope },
      { label: 'Schedule', path: '/dashboards/doctor/schedule', icon: Calendar },
      { label: 'Patient records', path: '/reports', icon: FileText },
      { label: 'Tariff guide', path: '/pricing', icon: DollarSign },
      { label: 'Wallet', path: '/dashboards/doctor/wallet', icon: Wallet },
    ],
    secondaryLinks: SHARED_ACCOUNT_LINKS,
    mobileTabs: [
      { label: 'Dashboard', path: '/dashboards/doctor', icon: LayoutDashboard, matchExact: true },
      { label: 'Queue', path: '/consultation', icon: Stethoscope },
      { label: 'Schedule', path: '/dashboards/doctor/schedule', icon: Calendar },
      { label: 'Records', path: '/reports', icon: FileText },
      { label: 'Wallet', path: '/dashboards/doctor/wallet', icon: Wallet },
    ],
  },
  'Pharmacy Partner': {
    role: 'Pharmacy Partner',
    workspaceTitle: 'Pharmacy desk',
    roleLabel: 'Pharmacy',
    primaryLinks: [
      { label: 'Overview', path: '/dashboards/pharmacy', icon: LayoutDashboard, matchExact: true },
      { label: 'Rx orders', path: '/prescriptions', icon: ClipboardList },
      { label: 'Tariff guide', path: '/pricing', icon: DollarSign },
      { label: 'Network map', path: '/find-kiosk', icon: MapPin },
      { label: 'Ledger', path: '/dashboards/pharmacy/wallet', icon: Wallet },
    ],
    secondaryLinks: SHARED_ACCOUNT_LINKS,
    mobileTabs: [
      { label: 'Dashboard', path: '/dashboards/pharmacy', icon: LayoutDashboard, matchExact: true },
      { label: 'Orders', path: '/prescriptions', icon: ClipboardList },
      { label: 'Ledger', path: '/dashboards/pharmacy/wallet', icon: Wallet },
      { label: 'Network', path: '/find-kiosk', icon: MapPin },
      { label: 'Profile', path: '/profile', icon: User },
    ],
  },
  'Laboratory Partner': {
    role: 'Laboratory Partner',
    workspaceTitle: 'Diagnostics lab',
    roleLabel: 'Laboratory',
    primaryLinks: [
      { label: 'Overview', path: '/dashboards/lab', icon: LayoutDashboard, matchExact: true },
      { label: 'Test requests', path: '/prescriptions', icon: FlaskConical },
      { label: 'Results & PDF', path: '/reports', icon: FileText },
      { label: 'Tariff guide', path: '/pricing', icon: DollarSign },
      { label: 'Ledger', path: '/dashboards/lab/wallet', icon: Wallet },
    ],
    secondaryLinks: SHARED_ACCOUNT_LINKS,
    mobileTabs: [
      { label: 'Dashboard', path: '/dashboards/lab', icon: LayoutDashboard, matchExact: true },
      { label: 'Requests', path: '/prescriptions', icon: FlaskConical },
      { label: 'Results', path: '/reports', icon: FileText },
      { label: 'Ledger', path: '/dashboards/lab/wallet', icon: Wallet },
      { label: 'Profile', path: '/profile', icon: User },
    ],
  },
  'Health Kiosk Partner': {
    role: 'Health Kiosk Partner',
    workspaceTitle: 'Kiosk operations',
    roleLabel: 'Kiosk operator',
    primaryLinks: [
      { label: 'Overview', path: '/dashboards/kiosk', icon: LayoutDashboard, matchExact: true },
      { label: 'Record vitals', path: '/vitals', icon: Activity },
      { label: 'Kiosk network', path: '/find-kiosk', icon: MapPin },
      { label: 'Host wallet', path: '/dashboards/kiosk/wallet', icon: Wallet },
    ],
    secondaryLinks: SHARED_ACCOUNT_LINKS,
    mobileTabs: [
      { label: 'Dashboard', path: '/dashboards/kiosk', icon: LayoutDashboard, matchExact: true },
      { label: 'Vitals', path: '/vitals', icon: Activity },
      { label: 'Sites', path: '/find-kiosk', icon: MapPin },
      { label: 'Wallet', path: '/dashboards/kiosk/wallet', icon: Wallet },
      { label: 'Profile', path: '/profile', icon: User },
    ],
  },
  'Delivery Rider': {
    role: 'Delivery Rider',
    workspaceTitle: 'Dispatch console',
    roleLabel: 'Delivery rider',
    primaryLinks: [
      { label: 'Deliveries', path: '/dashboards/rider', icon: LayoutDashboard, matchExact: true },
      { label: 'Order queue', path: '/prescriptions', icon: Package },
      { label: 'Care map', path: '/find-kiosk', icon: MapPin },
      { label: 'Payouts', path: '/dashboards/rider/wallet', icon: Wallet },
    ],
    secondaryLinks: SHARED_ACCOUNT_LINKS,
    mobileTabs: [
      { label: 'Dashboard', path: '/dashboards/rider', icon: LayoutDashboard, matchExact: true },
      { label: 'Orders', path: '/prescriptions', icon: Package },
      { label: 'Map', path: '/find-kiosk', icon: MapPin },
      { label: 'Wallet', path: '/dashboards/rider/wallet', icon: Wallet },
      { label: 'Profile', path: '/profile', icon: User },
    ],
  },
  Admin: {
    role: 'Admin',
    workspaceTitle: 'Platform admin',
    roleLabel: 'Administrator',
    primaryLinks: [
      { label: 'Overview', path: '/dashboards/admin/overview', icon: Home },
      { label: 'User directory', path: '/dashboards/admin/users', icon: Users },
      { label: 'Approvals', path: '/dashboards/admin/approvals', icon: CheckSquare },
      { label: 'Financials', path: '/dashboards/admin/finance', icon: DollarSign },
      { label: 'Tariff guide', path: '/pricing', icon: FileText },
      { label: 'Security logs', path: '/dashboards/admin/security', icon: Shield },
      { label: 'Settings', path: '/dashboards/admin/settings', icon: Settings },
    ],
    secondaryLinks: [
      { label: 'Kiosk directory', path: '/find-kiosk', icon: Building2 },
      ...SHARED_ACCOUNT_LINKS,
    ],
    mobileTabs: [],
  },
};

export const PUBLIC_NAV_LINKS: NavLinkItem[] = [
  { label: 'Care stations', path: '/find-kiosk', icon: MapPin },
  { label: 'Mobile app', path: '/download', icon: Download },
];

export const ROLE_ENTRY_CARDS: { role: UserRole; label: string; summary: string; icon: LucideIcon }[] = [
  { role: 'Doctor', label: 'Doctor', summary: 'Run video triage, issue Rx, and manage clinical schedules', icon: Stethoscope },
  { role: 'Pharmacy Partner', label: 'Pharmacy', summary: 'Receive verified prescriptions and manage fulfillment', icon: Pill },
  { role: 'Laboratory Partner', label: 'Laboratory', summary: 'Accept diagnostic requests and upload lab reports', icon: FlaskConical },
  { role: 'Health Kiosk Partner', label: 'Kiosk station', summary: 'Operate local vitals checks and assist virtual visits', icon: Building2 },
  { role: 'Delivery Rider', label: 'Dispatch rider', summary: 'Deliver fulfilled prescriptions across city zones', icon: Truck },
];

export function getNavigationForRole(role: string | null | undefined): RoleNavigationConfig {
  if (role && role in ROLE_NAVIGATION) {
    return ROLE_NAVIGATION[role as UserRole];
  }
  return ROLE_NAVIGATION.Patient;
}
