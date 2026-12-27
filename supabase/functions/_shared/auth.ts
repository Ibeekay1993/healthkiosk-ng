import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function sanitizeString(value: unknown, maxLen = 1000): string {
  return String(value ?? "")
    .trim()
    .slice(0, maxLen)
    .replace(/[<>]/g, "");
}

export function constantTimeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const min = Math.min(a.length, b.length);
  for (let i = 0; i < min; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function getServiceClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
}

/**
 * Verifies the caller's bearer token directly with Supabase Auth (fail closed)
 * and ensures their profile has not been rejected or deactivated.
 */
export async function validateAuthenticatedUser(req: Request) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    throw new Error("Unauthorized");
  }

  const rawToken = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!rawToken) {
    throw new Error("Unauthorized");
  }

  const service = getServiceClient();
  const { data, error } = await service.auth.getUser(rawToken);
  if (error || !data?.user) {
    throw new Error("Unauthorized");
  }

  const { data: profile } = await service
    .from("profiles")
    .select("id, role, status, full_name")
    .eq("id", data.user.id)
    .maybeSingle();

  const status = String(profile?.status || "active").toLowerCase();
  if (status === "rejected" || status === "suspended") {
    throw new Error("Account deactivated");
  }

  return {
    user: data.user,
    profile,
    service,
  };
}

export function getErrorStatus(error: unknown): number {
  if (!(error instanceof Error)) return 500;
  if (error.message === "Unauthorized") return 401;
  if (
    error.message === "Forbidden" ||
    error.message === "Account deactivated"
  ) {
    return 403;
  }
  if (error.message === "Not found") return 404;
  if (error.message.startsWith("Invalid")) return 400;
  return 500;
}
