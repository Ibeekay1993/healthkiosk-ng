import { describe, expect, it } from "vitest";
import { sanitizeIntendedPath } from "@/lib/safeRedirect";

describe("sanitizeIntendedPath", () => {
  it("preserves safe role dashboard and shared consultation routes", () => {
    expect(sanitizeIntendedPath("/consult", "Patient")).toBe("/consult");
    expect(sanitizeIntendedPath("/consultation?step=1", "Patient")).toBe("/consultation?step=1");
    expect(sanitizeIntendedPath("/dashboards/doctor/wallet", "Doctor")).toBe("/dashboards/doctor/wallet");
    expect(sanitizeIntendedPath("/dashboards/admin/approvals", "Admin")).toBe("/dashboards/admin/approvals");
  });

  it("blocks open redirects, protocol schemes, and auth-loop paths", () => {
    expect(sanitizeIntendedPath("https://evil.com", "Patient")).toBe("/dashboards/patient");
    expect(sanitizeIntendedPath("//evil.com/phish", "Doctor")).toBe("/dashboards/doctor");
    expect(sanitizeIntendedPath("javascript:alert(1)", "Patient")).toBe("/dashboards/patient");
    expect(sanitizeIntendedPath("/login", "Patient")).toBe("/dashboards/patient");
    expect(sanitizeIntendedPath("/admin-setup", "Patient")).toBe("/dashboards/patient");
  });

  it("blocks cross-role dashboard privilege jumps", () => {
    expect(sanitizeIntendedPath("/dashboards/admin/users", "Patient")).toBe("/dashboards/patient");
    expect(sanitizeIntendedPath("/dashboards/doctor/wallet", "Delivery Rider")).toBe("/dashboards/rider");
    expect(sanitizeIntendedPath("/dashboards/pharmacy", "Laboratory Partner")).toBe("/dashboards/lab");
  });
});
