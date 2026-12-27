import React from 'react';

interface PageHeaderProps {
  title: string;
  description?: string;
  meta?: string;
  actions?: React.ReactNode;
}

/**
 * High-contrast clinical page header shared across all 7 role workspaces.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  meta,
  actions,
}) => {
  return (
    <div className="flex flex-col gap-3 border-b border-[#B7CCD3] pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        {meta && (
          <p className="font-mono text-sm font-medium text-[#465A63]">{meta}</p>
        )}
        <h1 className="text-xl font-medium tracking-tight text-[#0C1A21] sm:text-2xl">
          {title}
        </h1>
        {description && (
          <p className="max-w-2xl text-sm leading-relaxed text-[#263840]">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
};
