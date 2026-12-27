import type { UserRole } from "@/types";

export const AUTH_REQUEST_TIMEOUT_MS = 20_000;
export const LAST_ACTIVITY_STORAGE_KEY = "healthkiosk-last-activity-at";
export const SESSION_START_STORAGE_KEY = "healthkiosk-session-started-at";
export const SESSION_SUBJECT_STORAGE_KEY = "healthkiosk-session-subject";
export const AUTH_SYNC_STORAGE_KEY = "healthkiosk-auth-sync";
export const AUTH_SYNC_CHANNEL = "healthkiosk-auth-sync";

export const MAX_SESSION_LIFETIME_MS = 12 * 60 * 60 * 1000; // 12 hours absolute cap
export const IDLE_WARNING_BEFORE_MS = 2 * 60 * 1000; // 2 min warning before auto sign-out
export const ACTIVITY_THROTTLE_MS = 15_000;

export const ADMIN_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 min for privileged admin sessions
export const KIOSK_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 min for shared physical kiosk desks
export const DEFAULT_IDLE_TIMEOUT_MS = 60 * 60 * 1000; // 60 min (1 hour) standard telemedicine idle limit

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

export interface AuthErrorLike {
  status?: number;
  code?: string;
  message?: string;
}

const REVOCATION_ERROR_CODES = new Set([
  "PGRST301",
  "PGRST302",
  "session_not_found",
  "session_expired",
  "user_not_found",
  "user_banned",
  "bad_jwt",
  "invalid_jwt",
  "refresh_token_not_found",
  "refresh_token_already_used",
]);

const REVOCATION_MESSAGE_PATTERN =
  /jwt expired|invalid jwt|user from sub claim.*does not exist|session.*not found|refresh token.*not found|invalid claim/i;

/**
 * Distinguishes definitive server-side session revocation (where clearing the
 * local session is required for security) from transient network, timeout,
 * WebView lock, or 5xx errors (where logging the user out would be harmful).
 */
export function isDefinitiveAuthRevocation(error: AuthErrorLike | null | undefined): boolean {
  if (!error) return false;
  if (error.status === 401 || error.status === 403) return true;
  if (typeof error.code === "string" && REVOCATION_ERROR_CODES.has(error.code)) return true;
  if (
    typeof error.status === "number" &&
    (error.status === 0 || error.status >= 500 || error.status === 408 || error.status === 429)
  ) {
    return false;
  }
  if (typeof error.message === "string" && REVOCATION_MESSAGE_PATTERN.test(error.message)) {
    return true;
  }
  return false;
}
