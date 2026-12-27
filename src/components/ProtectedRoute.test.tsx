import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import ProtectedRoute from "@/components/ProtectedRoute";

const mockUseAuth = vi.fn();

vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => mockUseAuth(),
}));

describe("ProtectedRoute", () => {
  it("redirects unauthenticated users to login", () => {
    mockUseAuth.mockReturnValue({
      user: null,
      loading: false,
      isSyncing: false,
      profile: null,
      userRole: null,
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={["/consult"]}>
        <Routes>
          <Route path="/login" element={<div>Login View</div>} />
          <Route
            path="/consult"
            element={
              <ProtectedRoute>
                <div>Secret Consult</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Login View")).toBeInTheDocument();
  });

  it("blocks rejected accounts fail-closed", () => {
    mockUseAuth.mockReturnValue({
      user: { id: "u1" },
      loading: false,
      isSyncing: false,
      profile: { status: "rejected", onboarding_completed: true, role: "Doctor" },
      userRole: "Doctor",
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={["/dashboards/doctor"]}>
        <Routes>
          <Route
            path="/dashboards/doctor"
            element={
              <ProtectedRoute allowedRoles={["Doctor"]}>
                <div>Doctor Console</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Account access restricted")).toBeInTheDocument();
  });

  it("redirects non-admin users away from admin routes", () => {
    mockUseAuth.mockReturnValue({
      user: { id: "u2" },
      loading: false,
      isSyncing: false,
      profile: { status: "approved", onboarding_completed: true, role: "Patient" },
      userRole: "Patient",
      logout: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={["/dashboards/admin/overview"]}>
        <Routes>
          <Route path="/dashboards/patient" element={<div>Patient Home</div>} />
          <Route
            path="/dashboards/admin/overview"
            element={
              <ProtectedRoute allowedRoles={["Admin"]}>
                <div>Admin Secret</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Patient Home")).toBeInTheDocument();
  });

  it("shows a retry screen instead of redirecting to onboarding on transient profile errors", () => {
    const refreshProfile = vi.fn();
    mockUseAuth.mockReturnValue({
      user: { id: "u3" },
      loading: false,
      isSyncing: false,
      profile: null,
      profileError: "Network timeout",
      userRole: null,
      logout: vi.fn(),
      refreshProfile,
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route path="/onboarding" element={<div>Onboarding View</div>} />
          <Route path="/login" element={<div>Login View</div>} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <div>Dashboard View</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Connection interrupted")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByText("Onboarding View")).not.toBeInTheDocument();
    expect(screen.queryByText("Login View")).not.toBeInTheDocument();
  });
});
