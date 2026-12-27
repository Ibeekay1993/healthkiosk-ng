const ALLOWED_ORIGINS = new Set([
  "https://healthkiosk.claimspilot.online",
  "https://kiosk-health.web.app",
  "https://kiosk-health.firebaseapp.com",
  "https://healthkiosk.ng",
  "https://www.healthkiosk.ng",
  "https://localhost",
  "http://localhost",
  "capacitor://localhost",
  "http://127.0.0.1:8080",
  "http://localhost:8080",
  "http://localhost:5173",
]);

export function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") || "";
  const allowedOrigin = ALLOWED_ORIGINS.has(origin)
    ? origin
    : "https://healthkiosk.claimspilot.online";

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
