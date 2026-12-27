import { describe, expect, it } from "vitest";
import {
  ADMIN_IDLE_TIMEOUT_MS,
  DEFAULT_IDLE_TIMEOUT_MS,
  evaluateSessionTiming,
  extractJwtSessionId,
  isDefinitiveAuthRevocation,
  KIOSK_IDLE_TIMEOUT_MS,
  MAX_SESSION_LIFETIME_MS,
} from "@/lib/sessionPolicy";

describe("sessionPolicy", () => {
  it("applies stricter idle limits for Admin and shared Health Kiosk workstations", () => {
    const start = 1_700_000_000_000;
    const adminEval = evaluateSessionTiming({
      now: start + ADMIN_IDLE_TIMEOUT_MS,
      lastActivityAt: start,
      sessionStartedAt: start,
      role: "Admin",
    });
    expect(adminEval.expired).toBe(true);
    expect(adminEval.reason).toBe("idle");

    const kioskEval = evaluateSessionTiming({
      now: start + KIOSK_IDLE_TIMEOUT_MS - 60_000,
      lastActivityAt: start,
      sessionStartedAt: start,
      role: "Health Kiosk Partner",
    });
    expect(kioskEval.expired).toBe(false);
    expect(kioskEval.warnSeconds).toBe(60);

    const patientEval = evaluateSessionTiming({
      now: start + KIOSK_IDLE_TIMEOUT_MS,
      lastActivityAt: start,
      sessionStartedAt: start,
      role: "Patient",
    });
    expect(patientEval.expired).toBe(false);
    expect(patientEval.idleRemainingMs).toBe(DEFAULT_IDLE_TIMEOUT_MS - KIOSK_IDLE_TIMEOUT_MS);
  });

  it("enforces absolute 10-hour maximum session cap regardless of recent activity", () => {
    const start = 1_700_000_000_000;
    const now = start + MAX_SESSION_LIFETIME_MS;
    const result = evaluateSessionTiming({
      now,
      lastActivityAt: now - 10_000,
      sessionStartedAt: start,
      role: "Doctor",
    });
    expect(result.expired).toBe(true);
    expect(result.reason).toBe("max_lifetime");
  });

  it("extracts valid UUID session_id from JWT payload cleanly", () => {
    const payload = btoa(JSON.stringify({ session_id: "11111111-2222-4333-8444-555555555555" }));
    expect(extractJwtSessionId(`hdr.${payload}.sig`)).toBe("11111111-2222-4333-8444-555555555555");
    expect(extractJwtSessionId("malformed")).toBeNull();
  });

  it("classifies only real session revocations as sign-out errors", () => {
    expect(isDefinitiveAuthRevocation({ status: 401 })).toBe(true);
    expect(isDefinitiveAuthRevocation({ status: 403 })).toBe(true);
    expect(isDefinitiveAuthRevocation({ code: "PGRST301" })).toBe(true);
    expect(isDefinitiveAuthRevocation({ code: "session_not_found" })).toBe(true);
    expect(isDefinitiveAuthRevocation({ message: "JWT expired" })).toBe(true);

    expect(isDefinitiveAuthRevocation({ message: "Authentication service did not respond in time." })).toBe(false);
    expect(isDefinitiveAuthRevocation({ message: "Failed to fetch" })).toBe(false);
    expect(isDefinitiveAuthRevocation({ status: 503, message: "Service unavailable" })).toBe(false);
    expect(isDefinitiveAuthRevocation({ status: 0, message: "Network error" })).toBe(false);
    expect(isDefinitiveAuthRevocation({ status: 429, message: "Too many requests" })).toBe(false);
    expect(isDefinitiveAuthRevocation(null)).toBe(false);
  });
});
