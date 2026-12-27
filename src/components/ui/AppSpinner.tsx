import React from "react";
import { cn } from "@/lib/utils";

interface AppSpinnerProps {
  size?: "sm" | "md";
  className?: string;
  label?: string;
}

/**
 * Single centralized clinical loading indicator across HealthKiosk NG.
 */
export const AppSpinner: React.FC<AppSpinnerProps> = ({
  size = "sm",
  className,
  label = "Loading",
}) => {
  const dimension = size === "md" ? "h-6 w-6" : "h-4 w-4";

  return (
    <span role="status" aria-live="polite" className={cn("inline-flex items-center justify-center shrink-0", className)}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={cn(dimension, "animate-spin")}
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="2.2"
        />
        <path
          d="M21 12a9 9 0 0 0-9-9"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
};

interface PageLoaderProps {
  fullScreen?: boolean;
  className?: string;
  label?: string;
}

export const PageLoader: React.FC<PageLoaderProps> = ({
  fullScreen = false,
  className,
  label = "Loading workspace",
}) => {
  return (
    <div
      className={cn(
        "flex w-full items-center justify-center text-[#0B5F73]",
        fullScreen ? "min-h-dvh bg-[#F4F8F9]" : "h-60",
        className,
      )}
    >
      <AppSpinner size="md" label={label} />
    </div>
  );
};

export default PageLoader;
