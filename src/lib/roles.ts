import type { UserRole } from "@/types";

export const ALL_USER_ROLES: readonly UserRole[] = [
  "Patient",
  "Doctor",
  "Pharmacy Partner",
  "Laboratory Partner",
  "Health Kiosk Partner",
  "Delivery Rider",
  "Admin",
] as const;

export const SELF_REGISTRABLE_ROLES: readonly Exclude<UserRole, "Admin">[] = [
  "Patient",
  "Doctor",
  "Pharmacy Partner",
  "Laboratory Partner",
  "Health Kiosk Partner",
  "Delivery Rider",
];

export function normalizeRole(dbRole: string | null | undefined): UserRole {
  switch ((dbRole || "").trim()) {
    case "admin":
    case "Admin":
      return "Admin";
    case "doctor":
    case "Doctor":
      return "Doctor";
    case "patient":
    case "Patient":
      return "Patient";
    case "vendor":
    case "Pharmacy Partner":
      return "Pharmacy Partner";
    case "Laboratory Partner":
    case "lab":
      return "Laboratory Partner";
    case "kiosk_partner":
    case "Health Kiosk Partner":
      return "Health Kiosk Partner";
    case "delivery_rider":
    case "Delivery Rider":
      return "Delivery Rider";
    default:
      return "Patient";
  }
}

export function isSelfRegistrableRole(role: string): role is Exclude<UserRole, "Admin"> {
  return (SELF_REGISTRABLE_ROLES as readonly string[]).includes(role);
}

export function getDashboardPathForRole(role: UserRole | string | null | undefined): string {
  const normalized = normalizeRole(role);
  switch (normalized) {
    case "Admin":
      return "/dashboards/admin";
    case "Doctor":
      return "/dashboards/doctor";
    case "Patient":
      return "/dashboards/patient";
    case "Pharmacy Partner":
      return "/dashboards/pharmacy";
    case "Laboratory Partner":
      return "/dashboards/lab";
    case "Health Kiosk Partner":
      return "/dashboards/kiosk";
    case "Delivery Rider":
      return "/dashboards/rider";
    default:
      return "/dashboards/patient";
  }
}

export function getAllowedDashboardPrefix(role: UserRole | string | null | undefined): string {
  const normalized = normalizeRole(role);
  switch (normalized) {
    case "Admin":
      return "/dashboards/admin";
    case "Doctor":
      return "/dashboards/doctor";
    case "Pharmacy Partner":
      return "/dashboards/pharmacy";
    case "Laboratory Partner":
      return "/dashboards/lab";
    case "Health Kiosk Partner":
      return "/dashboards/kiosk";
    case "Delivery Rider":
      return "/dashboards/rider";
    case "Patient":
    default:
      return "/dashboards/patient";
  }
}
