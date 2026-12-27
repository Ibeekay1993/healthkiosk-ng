import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#B7CCD3] bg-[#DDECEF]/45 px-6 py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[#B7CCD3] bg-white text-[#465A63]">
        <Icon size={18} strokeWidth={1.6} />
      </div>
      <p className="text-sm font-medium text-[#0C1A21]">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-sm leading-relaxed text-[#263840]">{description}</p>
      )}
      {actionLabel && onAction && (
        <Button size="sm" variant="outline" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
