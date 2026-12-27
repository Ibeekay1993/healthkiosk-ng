import React from 'react';
import WalletPage from './WalletPage';
import { PARTNER_WALLET_CONFIG, type PartnerWalletKey } from '@/config/wallets';

interface RoleWalletProps {
  roleKey: PartnerWalletKey;
}

const RoleWallet: React.FC<RoleWalletProps> = ({ roleKey }) => {
  const config = PARTNER_WALLET_CONFIG[roleKey];
  return <WalletPage {...config} />;
};

export default RoleWallet;
