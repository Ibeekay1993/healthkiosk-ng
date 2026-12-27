import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { Session, User } from "@supabase/supabase-js";
import { useNavigate, useLocation } from "react-router-dom";
import { Tables } from "@/integrations/supabase/types";
import {
  ACTIVITY_THROTTLE_MS,
  AUTH_SYNC_CHANNEL,
  AUTH_SYNC_STORAGE_KEY,
  evaluateSessionTiming,
  extractJwtSessionId,
  isDefinitiveAuthRevocation,
  LAST_ACTIVITY_STORAGE_KEY,
  SESSION_START_STORAGE_KEY,
  SESSION_SUBJECT_STORAGE_KEY,
  withAuthTimeout,
  type AuthErrorLike,
} from "@/lib/sessionPolicy";
import { performSecureSignOut } from "@/lib/authSession";
import { clearPrivateQueryCacheIfIdentityChanged } from "@/lib/authQueryCache";
import {
  getDashboardPathForRole,
  isSelfRegistrableRole,
  normalizeRole,
} from "@/lib/roles";
import { sanitizeIntendedPath } from "@/lib/safeRedirect";
import { SessionTimeoutDialog } from "@/components/auth/SessionTimeoutDialog";
import { queryClient } from "@/providers/queryClient";

export type Profile = Tables<"profiles">;
export interface GlobalNotification {
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
}

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  userRole: string | null;
  loading: boolean;
  isSyncing: boolean;
  profileError: string | null;
  connectionDegraded: boolean;
  globalNotification: GlobalNotification | null;
  login: (email: string, password: string) => Promise<void>;
  register: (
    firstName: string,
    lastName: string,
    email: string,
    password: string,
    role: string,
    phone?: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function syncSessionClocks(
  userId: string,
  accessToken?: string | null,
): { lastActivityAt: number; sessionStartedAt: number } {
  const now = Date.now();
  if (typeof window === "undefined") {
    return { lastActivityAt: now, sessionStartedAt: now };
  }

  const sessionId = extractJwtSessionId(accessToken) ?? "active";
  const subject = `${userId}:${sessionId}`;

  try {
    const storedSubject = window.localStorage.getItem(SESSION_SUBJECT_STORAGE_KEY);

    if (storedSubject !== subject) {
      window.localStorage.setItem(SESSION_SUBJECT_STORAGE_KEY, subject);
      window.localStorage.setItem(SESSION_START_STORAGE_KEY, String(now));
      window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
      return { lastActivityAt: now, sessionStartedAt: now };
    }

    const rawLast = Number(window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY));
    const rawStart = Number(window.localStorage.getItem(SESSION_START_STORAGE_KEY));
    const lastActivityAt = Number.isFinite(rawLast) && rawLast > 0 ? rawLast : now;
    const sessionStartedAt =
      Number.isFinite(rawStart) && rawStart > 0 ? rawStart : now;

    if (!Number.isFinite(rawLast) || rawLast <= 0) {
      window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(lastActivityAt));
    }
    if (!Number.isFinite(rawStart) || rawStart <= 0) {
      window.localStorage.setItem(SESSION_START_STORAGE_KEY, String(sessionStartedAt));
    }
    return { lastActivityAt, sessionStartedAt };
  } catch {
    return { lastActivityAt: now, sessionStartedAt: now };
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [connectionDegraded, setConnectionDegraded] = useState(false);
  const [globalNotification, setGlobalNotification] =
    useState<GlobalNotification | null>(null);
  const [timeoutWarningSeconds, setTimeoutWarningSeconds] = useState<
    number | null
  >(null);

  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;

  const lastActivityRef = useRef<number>(Date.now());
  const sessionStartedRef = useRef<number>(Date.now());
  const lastThrottleWriteRef = useRef<number>(0);
  const isRegisteringRef = useRef<boolean>(false);
  const lastProfileRef = useRef<Profile | null>(null);
  const inFlightProfileRef = useRef<{
    userId: string;
    promise: Promise<{ profile: Profile | null; error: AuthErrorLike | null }>;
  } | null>(null);

  const userRole = profile ? normalizeRole(profile.role) : null;

  const clearUnverifiedSession = useCallback(async (notice?: GlobalNotification) => {
    setTimeoutWarningSeconds(null);
    await performSecureSignOut({ scope: "local", broadcast: false });
    queryClient.clear();
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileError(null);
    setConnectionDegraded(false);
    lastProfileRef.current = null;
    inFlightProfileRef.current = null;
    if (notice) setGlobalNotification(notice);
  }, []);

  const fetchAndSetProfile = useCallback(
    async (
      currentUser: User,
      options?: { preserveExistingOnError?: boolean },
    ): Promise<{ profile: Profile | null; error: AuthErrorLike | null }> => {
      if (inFlightProfileRef.current?.userId === currentUser.id) {
        return inFlightProfileRef.current.promise;
      }

      const task = (async (): Promise<{
        profile: Profile | null;
        error: AuthErrorLike | null;
      }> => {
        setIsSyncing(true);
        const runQuery = async () =>
          withAuthTimeout(
            supabase
              .from("profiles")
              .select("*")
              .eq("id", currentUser.id)
              .maybeSingle(),
          );

        const retryDelaysMs = [600, 1400];
        let lastError: AuthErrorLike | null = null;

        try {
          for (let attempt = 0; attempt <= retryDelaysMs.length; attempt += 1) {
            try {
              const result = await runQuery();
              if (!result.error) {
                const loaded = result.data ?? null;
                lastProfileRef.current = loaded;
                setProfile(loaded);
                setProfileError(null);
                setConnectionDegraded(false);
                return { profile: loaded, error: null };
              }

              const errObj = result.error as AuthErrorLike;
              lastError = errObj;
              if (isDefinitiveAuthRevocation(errObj)) {
                break;
              }
            } catch (err) {
              lastError = {
                message:
                  err instanceof Error
                    ? err.message
                    : "Profile request timed out",
              };
            }

            if (attempt < retryDelaysMs.length) {
              const jitter = Math.floor(Math.random() * 200);
              await new Promise((resolve) =>
                window.setTimeout(resolve, retryDelaysMs[attempt] + jitter),
              );
            }
          }

          console.warn(
            "Profile fetch did not complete:",
            lastError?.message || "Unknown error",
          );
          if (
            options?.preserveExistingOnError &&
            lastProfileRef.current?.id === currentUser.id &&
            !isDefinitiveAuthRevocation(lastError)
          ) {
            setConnectionDegraded(true);
            return { profile: lastProfileRef.current, error: null };
          }

          if (!isDefinitiveAuthRevocation(lastError)) {
            setProfileError(
              "We could not refresh your account details right now. Check your connection and try again.",
            );
            setConnectionDegraded(true);
          }
          return { profile: null, error: lastError };
        } finally {
          setIsSyncing(false);
          if (inFlightProfileRef.current?.userId === currentUser.id) {
            inFlightProfileRef.current = null;
          }
        }
      })();

      inFlightProfileRef.current = { userId: currentUser.id, promise: task };
      return task;
    },
    [],
  );

  const logout = useCallback(async () => {
    setTimeoutWarningSeconds(null);
    await performSecureSignOut({ scope: "local", broadcast: true });
    queryClient.clear();
    setSession(null);
    setUser(null);
    setProfile(null);
    setProfileError(null);
    setConnectionDegraded(false);
    lastProfileRef.current = null;
    inFlightProfileRef.current = null;
    navigate("/login", { replace: true });
  }, [navigate]);

  useEffect(() => {
    let active = true;
    let activeLocalSession: Session | null = null;

    const checkUser = async () => {
      try {
        const {
          data: { session: localSession },
        } = await withAuthTimeout(supabase.auth.getSession());
        if (!active) return;

        if (!localSession?.user) {
          clearPrivateQueryCacheIfIdentityChanged(null);
          setSession(null);
          setUser(null);
          setProfile(null);
          setProfileError(null);
          setConnectionDegraded(false);
          return;
        }

        activeLocalSession = localSession;

        // Parallelize server JWT verification and authoritative profile lookup
        const [userVerifyRes, profileRes] = await Promise.all([
          withAuthTimeout(supabase.auth.getUser()).then(
            (res): { user: User | null; error: AuthErrorLike | null } => ({
              user: res.data.user,
              error: res.error as AuthErrorLike | null,
            }),
            (err): { user: User | null; error: AuthErrorLike | null } => ({
              user: null,
              error: {
                message:
                  err instanceof Error ? err.message : "Auth server unreachable",
              },
            }),
          ),
          fetchAndSetProfile(localSession.user, {
            preserveExistingOnError: true,
          }),
        ]);
        if (!active) return;

        const verifiedUser = userVerifyRes.user;
        if (userVerifyRes.error) {
          if (isDefinitiveAuthRevocation(userVerifyRes.error)) {
            await clearUnverifiedSession({
              title: "Session expired",
              message: "Your session has ended. Please sign in again.",
              type: "warning",
            });
            return;
          }
          // Transient mobile timeout / network / 5xx error: keep the active local session
          // alive instead of falsely logging the user out.
          setConnectionDegraded(true);
        } else if (!verifiedUser) {
          await clearUnverifiedSession({
            title: "Session expired",
            message: "Your session has ended. Please sign in again.",
            type: "warning",
          });
          return;
        }

        const resolvedUser = verifiedUser ?? localSession.user;
        clearPrivateQueryCacheIfIdentityChanged(resolvedUser.id);

        if (profileRes.error && isDefinitiveAuthRevocation(profileRes.error)) {
          await clearUnverifiedSession({
            title: "Session expired",
            message: "Please sign in again.",
            type: "warning",
          });
          return;
        }

        setSession(localSession);
        setUser(resolvedUser);

        const clocks = syncSessionClocks(
          resolvedUser.id,
          localSession.access_token,
        );
        lastActivityRef.current = clocks.lastActivityAt;
        sessionStartedRef.current = clocks.sessionStartedAt;
      } catch (err) {
        console.warn("Session bootstrap hit a transient error:", err);
        if (!active) return;
        if (activeLocalSession?.user) {
          setSession(activeLocalSession);
          setUser(activeLocalSession.user);
          setConnectionDegraded(true);
          setProfileError(
            "We could not refresh your account details right now. Check your connection and try again.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void checkUser();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!active) return;
        const currentUser = nextSession?.user ?? null;

        if (event === "SIGNED_OUT" || !currentUser) {
          clearPrivateQueryCacheIfIdentityChanged(null);
          queryClient.clear();
          setSession(null);
          setUser(null);
          setProfile(null);
          setProfileError(null);
          setConnectionDegraded(false);
          lastProfileRef.current = null;
          inFlightProfileRef.current = null;
          setTimeoutWarningSeconds(null);
          if (event === "SIGNED_OUT") {
            navigate("/", { replace: true });
          }
          return;
        }

        if (event === "SIGNED_IN") {
          if (isRegisteringRef.current) {
            return;
          }
          clearPrivateQueryCacheIfIdentityChanged(currentUser.id);
          const clocks = syncSessionClocks(
            currentUser.id,
            nextSession?.access_token,
          );
          lastActivityRef.current = clocks.lastActivityAt;
          sessionStartedRef.current = clocks.sessionStartedAt;

          // Defer Supabase DB queries outside the onAuthStateChange callback lock
          // (prevents mobile WebView / Safari deadlocks in supabase-js v2).
          window.setTimeout(() => {
            if (!active) return;
            void fetchAndSetProfile(currentUser, {
              preserveExistingOnError: true,
            }).then(async ({ profile: newProfile, error: profErr }) => {
              if (!active) return;
              if (profErr && isDefinitiveAuthRevocation(profErr)) {
                await clearUnverifiedSession({
                  title: "Session expired",
                  message: "Please sign in again.",
                  type: "warning",
                });
                return;
              }
              setSession(nextSession);
              setUser(currentUser);
              if (profErr) {
                return;
              }

              const newRole = newProfile
                ? normalizeRole(newProfile.role)
                : "Patient";
              const loc = locationRef.current;
              const currentPath = loc.pathname;
              const isPublicEntry =
                currentPath === "/" ||
                currentPath === "/landing" ||
                currentPath === "/login" ||
                currentPath === "/register" ||
                currentPath === "/admin-setup";

              if (isPublicEntry) {
                if (!newProfile?.onboarding_completed) {
                  navigate("/onboarding", { replace: true });
                } else {
                  const stateFrom = (
                    loc.state as {
                      from?: { pathname?: string; search?: string };
                    } | null
                  )?.from;
                  const rawTarget = stateFrom?.pathname
                    ? `${stateFrom.pathname}${stateFrom.search || ""}`
                    : null;
                  navigate(sanitizeIntendedPath(rawTarget, newRole), {
                    replace: true,
                  });
                }
              }
            });
          }, 0);
        } else if (event === "TOKEN_REFRESHED") {
          setSession(nextSession);
          setUser(currentUser);
          setConnectionDegraded(false);
        }
      },
    );

    // Re-verify live server auth when returning to tab or regaining connectivity,
    // without wiping active mobile sessions on transient cellular wake-up timeouts.
    const revalidateLiveSession = () => {
      if (!navigator.onLine) return;
      void (async () => {
        try {
          const {
            data: { session: localSession },
          } = await withAuthTimeout(supabase.auth.getSession(), 12_000);
          if (!localSession?.user || !active) return;

          const userResult = await withAuthTimeout(
            supabase.auth.getUser(),
            15_000,
          ).then(
            (res): { user: User | null; error: AuthErrorLike | null } => ({
              user: res.data.user,
              error: res.error as AuthErrorLike | null,
            }),
            (err): { user: User | null; error: AuthErrorLike | null } => ({
              user: null,
              error: {
                message: err instanceof Error ? err.message : "timeout",
              },
            }),
          );
          if (!active) return;
          if (userResult.error) {
            if (isDefinitiveAuthRevocation(userResult.error)) {
              await clearUnverifiedSession({
                title: "Session expired",
                message: "Please sign in again.",
                type: "warning",
              });
              navigate("/login", { replace: true });
              return;
            }
            setConnectionDegraded(true);
            return;
          }
          if (!userResult.user) {
            await clearUnverifiedSession({
              title: "Session expired",
              message: "Please sign in again.",
              type: "warning",
            });
            navigate("/login", { replace: true });
            return;
          }

          setConnectionDegraded(false);
          if (!lastProfileRef.current || lastProfileRef.current.id !== userResult.user.id) {
            void fetchAndSetProfile(userResult.user, {
              preserveExistingOnError: true,
            });
          }
        } catch {
          if (active) setConnectionDegraded(true);
        }
      })();
    };

    const handleVisibilityRevalidate = () => {
      if (document.visibilityState === "visible") {
        revalidateLiveSession();
      }
    };
    const handleOnlineRecover = () => {
      revalidateLiveSession();
    };
    document.addEventListener("visibilitychange", handleVisibilityRevalidate);
    window.addEventListener("online", handleOnlineRecover);

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibilityRevalidate);
      window.removeEventListener("online", handleOnlineRecover);
    };
  }, [clearUnverifiedSession, fetchAndSetProfile, navigate]);

  // Healthcare Idle Session & Absolute Lifetime Enforcement + Cross-Tab Sync
  useEffect(() => {
    if (!user) {
      setTimeoutWarningSeconds(null);
      return;
    }

    const recordActivity = () => {
      const now = Date.now();
      lastActivityRef.current = now;
      setTimeoutWarningSeconds(null);
      if (now - lastThrottleWriteRef.current >= ACTIVITY_THROTTLE_MS) {
        lastThrottleWriteRef.current = now;
        try {
          window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
        } catch {
          // Ignore storage quota restrictions
        }
      }
    };

    const events = [
      "mousedown",
      "keydown",
      "touchstart",
      "scroll",
      "click",
    ] as const;
    events.forEach((evt) =>
      window.addEventListener(evt, recordActivity, { passive: true }),
    );

    const checkInterval = window.setInterval(() => {
      let storedActivity = 0;
      try {
        storedActivity = Number(
          window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY) || "0",
        );
      } catch {
        storedActivity = 0;
      }
      const effectiveActivity = Math.max(
        lastActivityRef.current,
        Number.isFinite(storedActivity) ? storedActivity : 0,
      );

      const evaluation = evaluateSessionTiming({
        now: Date.now(),
        lastActivityAt: effectiveActivity,
        sessionStartedAt: sessionStartedRef.current,
        role: userRole,
      });

      if (evaluation.expired) {
        setGlobalNotification({
          title: "Session Timed Out",
          message:
            evaluation.reason === "max_lifetime"
              ? "Your 12-hour session limit ended for security. Please sign in again."
              : "You were signed out due to inactivity to protect patient records.",
          type: "warning",
        });
        void logout();
      } else {
        setTimeoutWarningSeconds(evaluation.warnSeconds);
      }
    }, 5_000);

    const handleStorageSync = (e: StorageEvent) => {
      if (e.key === AUTH_SYNC_STORAGE_KEY && e.newValue?.startsWith("logout:")) {
        void clearUnverifiedSession().then(() => {
          navigate("/login", { replace: true });
        });
      }
    };
    window.addEventListener("storage", handleStorageSync);

    let channel: BroadcastChannel | null = null;
    if ("BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel(AUTH_SYNC_CHANNEL);
        channel.onmessage = (event) => {
          if (event.data?.type === "LOGOUT") {
            void clearUnverifiedSession().then(() => {
              navigate("/login", { replace: true });
            });
          }
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
      window.clearInterval(checkInterval);
      window.removeEventListener("storage", handleStorageSync);
      channel?.close();
    };
  }, [user, userRole, logout, navigate, clearUnverifiedSession]);

  const handleContinueSession = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    try {
      window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
    } catch {
      // Ignore storage error
    }
    setTimeoutWarningSeconds(null);
  }, []);

  const login = async (email: string, password: string) => {
    setGlobalNotification(null);
    const { data, error } = await withAuthTimeout(
      supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password }),
    );
    if (error) throw error;
    if (!data.user || !data.session) {
      throw new Error("Authentication server did not issue a valid session.");
    }
  };

  const register = async (
    firstName: string,
    lastName: string,
    email: string,
    password: string,
    role: string,
    phone?: string,
  ) => {
    if (!isSelfRegistrableRole(role)) {
      throw new Error("Selected account role is not available for self-registration.");
    }
    if (password.length < 8) {
      throw new Error("Password must be at least 8 characters long.");
    }

    const fullName = `${firstName} ${lastName}`.trim();
    const cleanPhone = (phone || "").trim();
    isRegisteringRef.current = true;
    try {
      const { data, error } = await withAuthTimeout(
        supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              full_name: fullName,
              phone: cleanPhone || undefined,
              role,
            },
          },
        }),
      );

      if (error) throw error;
      if (!data.user) {
        throw new Error("Registration failed: no user returned.");
      }

      if (!data.session) {
        setGlobalNotification({
          title: "Verify your email",
          message: "We sent a confirmation link to your email address before signing in.",
          type: "info",
        });
        navigate("/login", { replace: true });
        return;
      }

      clearPrivateQueryCacheIfIdentityChanged(data.user.id);
      const clocks = syncSessionClocks(data.user.id, data.session.access_token);
      lastActivityRef.current = clocks.lastActivityAt;
      sessionStartedRef.current = clocks.sessionStartedAt;

      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: data.user.id,
          email: email.trim(),
          full_name: fullName,
          phone: cleanPhone || null,
          role,
          onboarding_completed: false,
        },
        { onConflict: "id" },
      );

      if (profileError) throw profileError;

      const { profile: newProfile } = await fetchAndSetProfile(data.user);
      setSession(data.session);
      setUser(data.user);
      const newRole = newProfile ? normalizeRole(newProfile.role) : normalizeRole(role);

      if (!newProfile?.onboarding_completed) {
        navigate("/onboarding", { replace: true });
      } else {
        navigate(getDashboardPathForRole(newRole), { replace: true });
      }
    } finally {
      isRegisteringRef.current = false;
    }
  };

  const refreshProfile = useCallback(() => {
    if (user) {
      void fetchAndSetProfile(user);
    }
  }, [user, fetchAndSetProfile]);

  const value: AuthContextType = {
    session,
    user,
    profile,
    userRole,
    loading,
    isSyncing,
    profileError,
    connectionDegraded,
    globalNotification,
    login,
    register,
    logout,
    refreshProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      <SessionTimeoutDialog
        remainingSeconds={timeoutWarningSeconds}
        onContinue={handleContinueSession}
        onSignOut={() => void logout()}
      />
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
