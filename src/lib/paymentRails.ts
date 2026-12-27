export type PaymentRailId = 'monnify_transfer' | 'monnify_card' | 'monnify_ussd' | 'opay_wallet';

export type PaymentRail = {
  id: PaymentRailId;
  label: string;
  provider: 'Monnify' | 'OPay';
  subtitle: string;
  badge: string;
};

export const paymentRails: PaymentRail[] = [
  {
    id: 'monnify_transfer',
    label: 'Bank transfer',
    provider: 'Monnify',
    subtitle: 'Simple transfer and checkout flow for Nigerians who prefer bank rails.',
    badge: 'Fast setup',
  },
  {
    id: 'monnify_card',
    label: 'Card payment',
    provider: 'Monnify',
    subtitle: 'Pay with debit or credit card in one clean step.',
    badge: 'One tap',
  },
  {
    id: 'monnify_ussd',
    label: 'USSD payment',
    provider: 'Monnify',
    subtitle: 'Useful for low-data and feature-phone friendly checkout.',
    badge: 'Low data',
  },
  {
    id: 'opay_wallet',
    label: 'OPay wallet',
    provider: 'OPay',
    subtitle: 'Wallet-style payment that feels familiar and quick on mobile.',
    badge: 'Mobile first',
  },
];

export const defaultPaymentRail: PaymentRailId = 'monnify_transfer';

export const paymentRailLabelMap: Record<PaymentRailId, string> = paymentRails.reduce(
  (acc, rail) => {
    acc[rail.id] = `${rail.provider} • ${rail.label}`;
    return acc;
  },
  {} as Record<PaymentRailId, string>,
);

export const getPaymentRailLabel = (paymentRailId?: string | null) => {
  if (!paymentRailId || !(paymentRailId in paymentRailLabelMap)) {
    return paymentRailLabelMap[defaultPaymentRail];
  }

  return paymentRailLabelMap[paymentRailId as PaymentRailId];
};
