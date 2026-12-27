const prefetchedRoles = new Set<string>();

function scheduleIdle(task: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof win.requestIdleCallback === "function") {
    const id = win.requestIdleCallback(task, { timeout: 1500 });
    return () => win.cancelIdleCallback?.(id);
  }

  const timer = window.setTimeout(task, 250);
  return () => window.clearTimeout(timer);
}

/**
 * Prefetches primary lazy route chunks for the signed-in user's role during idle frames
 * so workspace tab switches resolve instantaneously without spinner flashes.
 */
export function prefetchRoleRoutes(role: string | null): () => void {
  if (!role || prefetchedRoles.has(role)) return () => {};

  return scheduleIdle(() => {
    prefetchedRoles.add(role);

    const common = [
      () => import("@/pages/Profile"),
      () => import("@/pages/FindKiosk"),
    ];

    const byRole: Record<string, Array<() => Promise<unknown>>> = {
      Patient: [
        () => import("@/pages/dashboards/PatientDashboard"),
        () => import("@/pages/Chat"),
        () => import("@/pages/Appointments"),
        () => import("@/pages/Prescriptions"),
        () => import("@/pages/Consultation"),
        () => import("@/pages/Reports"),
      ],
      Doctor: [
        () => import("@/pages/dashboards/DoctorDashboard"),
        () => import("@/pages/Consultation"),
        () => import("@/pages/dashboards/doctor/DoctorSchedule"),
        () => import("@/pages/Reports"),
        () => import("@/pages/dashboards/DoctorWallet"),
        () => import("@/pages/dashboards/doctor/PrescriptionComposer"),
      ],
      "Pharmacy Partner": [
        () => import("@/pages/dashboards/PharmacyDashboard"),
        () => import("@/pages/Prescriptions"),
        () => import("@/pages/dashboards/RoleWallet"),
      ],
      "Laboratory Partner": [
        () => import("@/pages/dashboards/LabDashboard"),
        () => import("@/pages/Prescriptions"),
        () => import("@/pages/Reports"),
        () => import("@/pages/dashboards/RoleWallet"),
      ],
      "Health Kiosk Partner": [
        () => import("@/pages/dashboards/KioskPartnerDashboard"),
        () => import("@/pages/Vitals"),
        () => import("@/pages/dashboards/RoleWallet"),
      ],
      "Delivery Rider": [
        () => import("@/pages/dashboards/RiderDashboard"),
        () => import("@/pages/Prescriptions"),
        () => import("@/pages/dashboards/RoleWallet"),
      ],
      Admin: [
        () => import("@/pages/dashboards/admin/AdminOverview"),
        () => import("@/pages/dashboards/admin/AdminApprovals"),
        () => import("@/pages/dashboards/admin/AdminUsers"),
        () => import("@/pages/dashboards/admin/AdminFinance"),
      ],
    };

    const loaders = [...common, ...(byRole[role] || [])];
    for (const load of loaders) {
      void load().catch(() => {
        // Ignore transient network prefetch misses
      });
    }
  });
}
