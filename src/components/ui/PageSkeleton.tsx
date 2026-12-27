import React from 'react';

export const PageSkeleton: React.FC = () => {
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="space-y-2 border-b border-border pb-5">
        <div className="h-4 w-28 rounded bg-muted" />
        <div className="h-7 w-56 rounded-lg bg-muted" />
        <div className="h-4 w-80 max-w-full rounded bg-muted/70" />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 space-y-3 rounded-xl border border-border bg-card p-5">
            <div className="h-4 w-20 rounded bg-muted" />
            <div className="h-7 w-16 rounded bg-muted" />
            <div className="h-3 w-24 rounded bg-muted/60" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 h-80 space-y-4 rounded-xl border border-border bg-card p-6">
          <div className="h-5 w-44 rounded bg-muted" />
          <div className="h-56 w-full rounded-lg bg-muted/40" />
        </div>
        <div className="h-80 space-y-3 rounded-xl border border-border bg-card p-6">
          <div className="h-5 w-32 rounded bg-muted" />
          {[1, 2, 3, 4].map((j) => (
            <div key={j} className="h-12 w-full rounded-lg bg-muted/40" />
          ))}
        </div>
      </div>
    </div>
  );
};

export default PageSkeleton;
