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
    <div className="space-y-2.5">
      <div className="grid gap-3 md:grid-cols-2">
        {paymentRails.map((rail) => {
          const active = value === rail.id;
          return (
            <button
              key={rail.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(rail.id)}
              className={cn(
                'rounded-lg border p-3.5 text-left transition-colors',
                active
                  ? 'border-[#0B5F73] bg-[#DDECEF]/60'
                  : 'border-[#6F8A94] bg-white hover:border-[#0B5F73]',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-[#0C1A21]">{rail.provider}</p>
                  <p className="text-sm text-[#465A63]">{rail.label}</p>
                </div>
                <span
                  className={cn(
                    'inline-flex items-center rounded-md border px-2.5 py-0.5 text-sm font-medium',
                    active
                      ? 'border-[#0B5F73] bg-[#0B5F73] text-white'
                      : 'border-[#B7CCD3] bg-[#F4F8F9] text-[#465A63]',
                  )}
                >
                  {rail.badge}
                </span>
              </div>
              {showDescription && (
                <p className="mt-2.5 text-sm leading-relaxed text-[#263840]">
                  {rail.subtitle}
                </p>
              )}
            </button>
          );
        })}
      </div>
      <p className="text-sm text-[#465A63]">
        Doctor payouts are held in escrow and released after you confirm consultation completion.
      </p>
    </div>
  );
};
