import React from "react";
import type { LucideIcon, LucideProps } from "lucide-react";

export const ICON_STROKE_WIDTH = 1.5;

export const ICON_SIZES = {
  sm: 14,
  md: 16,
  lg: 18,
} as const;

interface AppIconProps extends Omit<LucideProps, "size" | "strokeWidth"> {
  icon: LucideIcon;
  size?: keyof typeof ICON_SIZES | number;
}

/**
 * Standard inline vector icon wrapper enforcing HealthKiosk NG's unified 1.5 SVG stroke.
 */
export const AppIcon: React.FC<AppIconProps> = ({
  icon: Icon,
  size = "md",
  ...props
}) => {
  const pixelSize = typeof size === "number" ? size : ICON_SIZES[size];
  return <Icon size={pixelSize} strokeWidth={ICON_STROKE_WIDTH} aria-hidden="true" {...props} />;
};
