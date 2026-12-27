import type { WalletPageProps } from '@/pages/dashboards/WalletPage';

export type PartnerWalletKey = 'pharmacy' | 'lab' | 'kiosk' | 'rider';

export const PARTNER_WALLET_CONFIG: Record<PartnerWalletKey, WalletPageProps> = {
  pharmacy: {
    title: 'Pharmacy ledger',
    subtitle: 'Track prescription dispensing payouts, pending settlements, and bank withdrawals',
    balanceLabel: 'Available balance',
    balanceValue: 'NGN 0.00',
    dashboardPath: '/dashboards/pharmacy',
    primaryActionLabel: 'View orders',
    primaryActionPath: '/prescriptions',
    summary: [
      { label: 'Paid out', value: 'NGN 0.00' },
      { label: 'Pending', value: 'NGN 0.00' },
      { label: 'Orders', value: '0' },
    ],
  },
  lab: {
    title: 'Laboratory ledger',
    subtitle: 'Track diagnostic test settlements, pending sample fees, and payout history',
    balanceLabel: 'Available balance',
    balanceValue: 'NGN 0.00',
    dashboardPath: '/dashboards/lab',
    primaryActionLabel: 'View requests',
    primaryActionPath: '/reports',
    summary: [
      { label: 'Paid out', value: 'NGN 0.00' },
      { label: 'Pending', value: 'NGN 0.00' },
      { label: 'Samples', value: '0' },
    ],
  },
  kiosk: {
    title: 'Kiosk host ledger',
    subtitle: 'Monitor kiosk intake earnings, settlement runs, and transfer history',
    balanceLabel: 'Available balance',
    balanceValue: 'NGN 0.00',
    dashboardPath: '/dashboards/kiosk',
    primaryActionLabel: 'Care directory',
    primaryActionPath: '/find-kiosk',
    summary: [
      { label: 'Paid out', value: 'NGN 0.00' },
      { label: 'Pending', value: 'NGN 0.00' },
      { label: 'Entries', value: '0' },
    ],
  },
  rider: {
    title: 'Rider payouts',
    subtitle: 'Review completed medication deliveries, trip settlements, and withdrawals',
    balanceLabel: 'Available balance',
    balanceValue: 'NGN 0.00',
    dashboardPath: '/dashboards/rider',
    primaryActionLabel: 'Dispatch queue',
    primaryActionPath: '/dashboards/rider',
    summary: [
      { label: 'Paid out', value: 'NGN 0.00' },
      { label: 'Pending', value: 'NGN 0.00' },
      { label: 'Deliveries', value: '0' },
    ],
  },
};
