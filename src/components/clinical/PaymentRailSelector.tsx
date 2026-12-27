import React from 'react';
import { paymentRails, type PaymentRailId } from '@/lib/paymentRails';
import { cn } from '@/lib/utils';

interface PaymentRailSelectorProps {
  value: PaymentRailId;
  onChange: (value: PaymentRailId) => void;
  showDescription?: boolean;
}

/**
 * Shared Nigerian healthcare payment rail selector (Monnify / OPay).
 */
export const PaymentRailSelector: React.FC<PaymentRailSelectorProps> = ({
  value,
  onChange,
  showDescription = true,
}) => {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-2">
        {paymentRails.map((rail) => {
          const active = value === rail.id;
          return (
            <button
              key={rail.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(rail.id)}
              className={cn(
                'rounded-lg border px-3 py-2 text-left transition-colors',
                active
                  ? 'border-[#0B5F73] bg-[#0B5F73] text-white'
                  : 'border-[#6F8A94] bg-white text-[#0C1A21] hover:border-[#0B5F73]',
              )}
            >
              <p className="text-sm font-medium leading-tight">{rail.provider}</p>
              <p
                className={cn(
                  'mt-0.5 text-xs leading-tight',
                  active ? 'text-[#E4F2F5]' : 'text-[#465A63]',
                )}
              >
                {rail.label}
              </p>
              {showDescription && (
                <p
                  className={cn(
                    'mt-1.5 text-xs leading-snug',
                    active ? 'text-[#E4F2F5]' : 'text-[#263840]',
                  )}
                >
                  {rail.subtitle}
                </p>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-xs leading-snug text-[#465A63]">
        Payouts are held in escrow until you confirm consultation completion.
      </p>
    </div>
  );
};
