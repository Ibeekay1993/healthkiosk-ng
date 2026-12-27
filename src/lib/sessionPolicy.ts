import type { UserRole } from "@/types";

export const AUTH_REQUEST_TIMEOUT_MS = 20_000;
export const LAST_ACTIVITY_STORAGE_KEY = "healthkiosk-last-activity-at";
export const SESSION_START_STORAGE_KEY = "healthkiosk-session-started-at";
export const SESSION_SUBJECT_STORAGE_KEY = "healthkiosk-session-subject";
export const AUTH_SYNC_STORAGE_KEY = "healthkiosk-auth-sync";
export const AUTH_SYNC_CHANNEL = "healthkiosk-auth-sync";

export const MAX_SESSION_LIFETIME_MS = 10 * 60 * 60 * 1000; // 10 hours absolute cap
export const IDLE_WARNING_BEFORE_MS = 2 * 60 * 1000; // 2 min warning before auto sign-out
export const ACTIVITY_THROTTLE_MS = 15_000;

export const ADMIN_IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 min for privileged admin sessions
export const KIOSK_IDLE_TIMEOUT_MS = 20 * 60 * 1000; // 20 min for shared physical kiosk desks
export const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 min standard telemedicine idle limit

export function getSessionInactivityTimeout(role: UserRole | string | null | undefined): number {
  if (role === "Admin" || role === "admin") return ADMIN_IDLE_TIMEOUT_MS;
  if (role === "Health Kiosk Partner" || role === "kiosk_partner") return KIOSK_IDLE_TIMEOUT_MS;
  return DEFAULT_IDLE_TIMEOUT_MS;
}

export function withAuthTimeout<T>(
  promise: PromiseLike<T>,
  timeoutMs = AUTH_REQUEST_TIMEOUT_MS,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = globalThis.setTimeout(
      () => reject(new Error("Authentication service did not respond in time.")),
      timeoutMs,
    );
    Promise.resolve(promise).then(
      (value) => {
        globalThis.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        globalThis.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export interface SessionTimingEvaluation {
  expired: boolean;
  reason: "idle" | "max_lifetime" | null;
  idleRemainingMs: number;
  lifetimeRemainingMs: number;
  remainingMs: number;
  warnSeconds: number | null;
}

export function evaluateSessionTiming(params: {
  now: number;
  lastActivityAt: number;
  sessionStartedAt: number;
  role: UserRole | string | null | undefined;
}): SessionTimingEvaluation {
  const idleLimit = getSessionInactivityTimeout(params.role);
  const idleRemainingMs = Math.max(0, idleLimit - Math.max(0, params.now - params.lastActivityAt));
  const lifetimeRemainingMs = Math.max(
    0,
    MAX_SESSION_LIFETIME_MS - Math.max(0, params.now - params.sessionStartedAt),
  );

  if (idleRemainingMs <= 0) {
    return {
      expired: true,
      reason: "idle",
      idleRemainingMs: 0,
      lifetimeRemainingMs,
      remainingMs: 0,
      warnSeconds: null,
    };
  }
  if (lifetimeRemainingMs <= 0) {
    return {
      expired: true,
      reason: "max_lifetime",
      idleRemainingMs,
      lifetimeRemainingMs: 0,
      remainingMs: 0,
      warnSeconds: null,
    };
  }

  const remainingMs = Math.min(idleRemainingMs, lifetimeRemainingMs);
  const warnSeconds =
    idleRemainingMs <= IDLE_WARNING_BEFORE_MS ? Math.max(1, Math.ceil(idleRemainingMs / 1000)) : null;

  return {
    expired: false,
    reason: null,
    idleRemainingMs,
    lifetimeRemainingMs,
    remainingMs,
    warnSeconds,
  };
}

export function extractJwtSessionId(accessToken?: string | null): string | null {
  if (!accessToken) return null;
  try {
    const [, payload] = accessToken.split(".");
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const json = atob(padded);
    const parsed = JSON.parse(json) as { session_id?: unknown };
    return typeof parsed.session_id === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(parsed.session_id)
      ? parsed.session_id
      : null;
  } catch {
    return null;
  }
}
