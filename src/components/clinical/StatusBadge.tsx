import React from 'react';
import { cn } from '@/lib/utils';

export type StatusTone = 'active' | 'pending' | 'warning' | 'danger' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  mono?: boolean;
  className?: string;
}

const DOT_COLOR: Record<StatusTone, string> = {
  active: 'bg-emerald-600',
  pending: 'bg-amber-600',
  warning: 'bg-amber-600',
  danger: 'bg-red-600',
  neutral: 'bg-[#465A63]',
};

const TEXT_COLOR: Record<StatusTone, string> = {
  active: 'text-emerald-900 border-emerald-300 bg-emerald-50',
  pending: 'text-amber-900 border-amber-300 bg-amber-50',
  warning: 'text-amber-900 border-amber-300 bg-amber-50',
  danger: 'text-red-900 border-red-300 bg-red-50',
  neutral: 'text-[#263840] border-[#B7CCD3] bg-[#DDECEF]/65',
};

/**
 * HealthKiosk signature indicator: 6px status dot + crisp high-contrast badge.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = 'neutral',
  mono = false,
  className,
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-sm font-medium',
        mono && 'font-mono',
        TEXT_COLOR[tone],
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', DOT_COLOR[tone])} />
      <span>{label}</span>
    </span>
  );
};
