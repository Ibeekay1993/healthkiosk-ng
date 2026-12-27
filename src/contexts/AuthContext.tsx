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
  LAST_ACTIVITY_STORAGE_KEY,
  SESSION_START_STORAGE_KEY,
  SESSION_SUBJECT_STORAGE_KEY,
  withAuthTimeout,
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

  const userRole = profile ? normalizeRole(profile.role) : null;

  const clearUnverifiedSession = useCallback(async (notice?: GlobalNotification) => {
    setTimeoutWarningSeconds(null);
    await performSecureSignOut({ scope: "local", broadcast: false });
    queryClient.clear();
    setSession(null);
    setUser(null);
    setProfile(null);
    if (notice) setGlobalNotification(notice);
  }, []);

  const fetchAndSetProfile = useCallback(async (currentUser: User): Promise<{ profile: Profile | null; error: boolean }> => {
    setIsSyncing(true);
    try {
      const { data, error } = await withAuthTimeout(
        supabase
          .from("profiles")
          .select("*")
          .eq("id", currentUser.id)
          .maybeSingle(),
      );

      if (error) {
        console.error("Error fetching authoritative profile:", error.message);
        setProfile(null);
        return { profile: null, error: true };
      }

      setProfile(data ?? null);
      return { profile: data ?? null, error: false };
    } catch (err) {
      console.error("Profile fetch timed out or Supabase unreachable:", err);
      setProfile(null);
      return { profile: null, error: true };
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setTimeoutWarningSeconds(null);
    await performSecureSignOut({ scope: "local", broadcast: true });
    queryClient.clear();
    setSession(null);
    setUser(null);
    setProfile(null);
    navigate("/login", { replace: true });
  }, [navigate]);

  useEffect(() => {
    let active = true;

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
          return;
        }

        // Parallelize server JWT verification and authoritative profile lookup
        const [userVerifyRes, profileRes] = await Promise.all([
          withAuthTimeout(supabase.auth.getUser()).then(
            (res): { user: User | null; error: Error | null } => ({
              user: res.data.user,
              error: res.error,
            }),
            (): { user: User | null; error: Error | null } => ({
              user: null,
              error: new Error("Auth server unreachable"),
            }),
          ),
          fetchAndSetProfile(localSession.user),
        ]);
        if (!active) return;

        const verifiedUser = userVerifyRes.user;
        if (userVerifyRes.error || !verifiedUser) {
          await clearUnverifiedSession({
            title: "Session verification failed",
            message: "Your session could not be verified with the server. Sign in again.",
            type: "warning",
          });
          return;
        }

        clearPrivateQueryCacheIfIdentityChanged(verifiedUser.id);

        if (profileRes.error) {
          await clearUnverifiedSession({
            title: "Server verification failed",
            message: "Database verification is currently unavailable. Signed out to protect clinical records.",
            type: "warning",
          });
          return;
        }

        setSession(localSession);
        setUser(verifiedUser);

        const clocks = syncSessionClocks(
          verifiedUser.id,
          localSession.access_token,
        );
        lastActivityRef.current = clocks.lastActivityAt;
        sessionStartedRef.current = clocks.sessionStartedAt;
      } catch (err) {
        console.error("Session bootstrap error:", err);
        if (active) {
          await clearUnverifiedSession();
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

          void fetchAndSetProfile(currentUser).then(async ({ profile: newProfile, error: profErr }) => {
            if (!active) return;
            if (profErr) {
              await clearUnverifiedSession({
                title: "Sign in incomplete",
                message: "Unable to verify profile record on server.",
                type: "error",
              });
              return;
            }
            setSession(nextSession);
            setUser(currentUser);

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
        } else if (event === "TOKEN_REFRESHED") {
          setSession(nextSession);
          setUser(currentUser);
        }
      },
    );

    // Re-verify live server auth when returning to tab so revoked sessions cannot linger,
    // without wiping active mobile sessions on transient cellular wake-up timeouts.
    const handleVisibilityRevalidate = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void (async () => {
          const {
            data: { session: localSession },
          } = await supabase.auth.getSession();
          if (!localSession?.user) return;
          const userResult = await withAuthTimeout(supabase.auth.getUser(), 15_000).then(
            (res): { user: User | null; error: { message?: string; status?: number } | null } => ({
              user: res.data.user,
              error: res.error,
            }),
            (): { user: User | null; error: { message?: string; status?: number } | null } => ({
              user: null,
              error: { message: "timeout" },
            }),
          );
          if (!active) return;
          if (userResult.error) {
            const status = userResult.error.status;
            if (status === 401 || status === 403) {
              await clearUnverifiedSession({
                title: "Session expired",
                message: "Please sign in again.",
                type: "warning",
              });
              navigate("/login", { replace: true });
            }
            return;
          }
          if (!userResult.user) {
            await clearUnverifiedSession({
              title: "Session expired",
              message: "Please sign in again.",
              type: "warning",
            });
            navigate("/login", { replace: true });
          }
        })();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityRevalidate);

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibilityRevalidate);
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
              ? "Your 10-hour session limit ended for security. Please sign in again."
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
