import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface MetricTileProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  highlight?: boolean;
  className?: string;
  onClick?: () => void;
}

/**
 * Uniform metric card for role consoles. Labels use 14px weight-500 contrast
 * and figures use tabular numerals.
 */
export const MetricTile: React.FC<MetricTileProps> = ({
  label,
  value,
  hint,
  icon: Icon,
  highlight = false,
  className,
  onClick,
}) => {
  return (
    <Card
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'flex flex-col justify-between gap-2 rounded-xl border border-[#B7CCD3] bg-white p-4 shadow-[0_2px_8px_rgba(12,26,33,0.05)]',
        onClick &&
          'cursor-pointer text-left transition-clinical hover:border-[#0B5F73] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5F73]',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-[#465A63]">{label}</span>
        {Icon && (
          <Icon
            size={17}
            strokeWidth={1.6}
            className={highlight ? 'text-[#0B5F73]' : 'text-[#465A63]'}
          />
        )}
      </div>
      <div className="space-y-1">
        <p
          className={cn(
            'text-2xl font-medium tracking-tight tabular-nums',
            highlight ? 'text-[#0B5F73]' : 'text-[#0C1A21]'
          )}
        >
          {value}
        </p>
        {hint && (
          <p className="text-sm text-[#465A63]">{hint}</p>
        )}
      </div>
    </Card>
  );
};
