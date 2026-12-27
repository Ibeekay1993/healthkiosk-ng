import type { UserRole } from "@/types";
import { getAllowedDashboardPrefix, getDashboardPathForRole, normalizeRole } from "@/lib/roles";

const BLOCKED_AUTH_PATHS = [
  "/login",
  "/register",
  "/admin-setup",
  "/unauthorized",
];

const SHARED_AUTHENTICATED_PREFIXES = [
  "/consultation",
  "/consult",
  "/consults",
  "/chat",
  "/pre-consultation",
  "/appointments",
  "/prescriptions",
  "/reports",
  "/Reports",
  "/records",
  "/profile",
  "/vitals",
  "/video",
  "/vision",
  "/vendor-selection",
  "/lab-selection",
  "/find-kiosk",
  "/subscription",
  "/onboarding",
  "/download",
  "/install",
];

/**
 * Validates any stored or navigation-state post-login redirect path against
 * open redirects, auth loops, and cross-role dashboard jumps.
 */
export function sanitizeIntendedPath(
  rawPath: string | null | undefined,
  role: UserRole | string | null | undefined,
): string {
  const normalized = normalizeRole(role);
  const fallback = getDashboardPathForRole(normalized);

  if (!rawPath || typeof rawPath !== "string") return fallback;

  const trimmed = rawPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    /[\r\n\0]/.test(trimmed) ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
  ) {
    return fallback;
  }

  const pathname = trimmed.split(/[?#]/)[0] || "/";
  if (
    pathname === "/" ||
    pathname === "/landing" ||
    BLOCKED_AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  ) {
    return fallback;
  }

  if (normalized === "Admin" && pathname.startsWith("/dashboards/")) {
    return trimmed;
  }

  const allowedDashboardPrefix = getAllowedDashboardPrefix(normalized);
  if (
    pathname === allowedDashboardPrefix ||
    pathname.startsWith(`${allowedDashboardPrefix}/`)
  ) {
    return trimmed;
  }

  if (
    SHARED_AUTHENTICATED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return trimmed;
  }

  return fallback;
}
