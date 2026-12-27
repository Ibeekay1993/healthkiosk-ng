import React from "react";
import { cn } from "@/lib/utils";

export type StatusTone = "active" | "pending" | "warning" | "danger" | "neutral";

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  mono?: boolean;
  className?: string;
}

const DOT_COLOR: Record<Exclude<StatusTone, "neutral">, string> = {
  active: "bg-[#0B5F73]",
  pending: "bg-[#8A5A00]",
  warning: "bg-[#8A5A00]",
  danger: "bg-[#B42318]",
};

/**
 * Quiet clinical record status tag: neutral surface, dark ink text,
 * and a restrained 6px indicator dot only where semantic state applies.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  label,
  tone = "neutral",
  mono = false,
  className,
}) => {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-2.5 py-0.5 text-xs font-medium text-[#0C1A21]",
        mono && "font-mono tabular-nums",
        className,
      )}
    >
      {tone !== "neutral" && (
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", DOT_COLOR[tone])} />
      )}
      <span>{label}</span>
    </span>
  );
};
