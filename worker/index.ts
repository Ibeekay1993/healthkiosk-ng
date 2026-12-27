import { env } from "cloudflare:workers";

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "host",
  "cf-connecting-ip",
  "cf-ipcountry",
  "cf-ray",
  "cf-visitor",
  "x-forwarded-host",
  "x-forwarded-proto",
]);

const STRIPPED_UPSTREAM_RESPONSE_HEADERS = new Set([
  "server",
  "set-cookie",
  "report-to",
  "nel",
  "cf-ray",
  "cf-cache-status",
  "x-served-by",
  "endpoint-load-metrics",
]);

function shouldStripUpstreamHeader(headerName: string): boolean {
  const lower = headerName.toLowerCase();
  return (
    STRIPPED_UPSTREAM_RESPONSE_HEADERS.has(lower) ||
    lower.startsWith("sb-") ||
    lower.startsWith("x-sb-") ||
    lower.startsWith("x-supabase-") ||
    lower.startsWith("x-deno-") ||
    lower.startsWith("x-kong-") ||
    lower.startsWith("x-envoy-")
  );
}

function sanitizeHeaderList(value: string): string | null {
  const kept = value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => {
      const lower = part.toLowerCase();
      return (
        part.length > 0 &&
        !lower.startsWith("x-supabase") &&
        !lower.startsWith("x-sb-") &&
        !lower.startsWith("sb-")
      );
    });
  return kept.length > 0 ? kept.join(", ") : null;
}

const SECURITY_HEADERS: Record<string, string> = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(self), geolocation=(self), payment=(), usb=()",
};

function applyHeaders(source: Headers, extra: Record<string, string> = {}): Headers {
  const out = new Headers(source);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    out.set(key, value);
  }
  for (const [key, value] of Object.entries(extra)) {
    out.set(key, value);
  }
  return out;
}

function buildCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("Origin");
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
      request.headers.get("Access-Control-Request-Headers") ||
      "authorization, apikey, content-type, x-client-info, prefer, range",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

async function handleSupabaseProxy(request: Request, url: URL): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request) });
  }

  const baseUrl = env.SUPABASE_URL?.trim();
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!baseUrl || !publishableKey) {
    console.error(JSON.stringify({ event: "proxy_misconfigured", path: url.pathname }));
    return Response.json(
      { error: "Backend gateway secrets are not configured." },
      { status: 500 },
    );
  }

  const upstreamPath = url.pathname.replace(/^\/api\/supabase/, "") || "/";
  const upstreamUrl = `${baseUrl.replace(/\/$/, "")}${upstreamPath}${url.search}`;

  const upstreamHeaders = new Headers();
  for (const [key, value] of request.headers.entries()) {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      upstreamHeaders.set(key, value);
    }
  }

  upstreamHeaders.set("apikey", publishableKey);
  const authHeader = request.headers.get("Authorization");
  if (!authHeader || authHeader === "Bearer session-gateway") {
    upstreamHeaders.set("Authorization", `Bearer ${publishableKey}`);
  }
  // Normalize Origin to allowed CORS origin if Capacitor/browser differs
  if (!upstreamHeaders.has("Origin")) {
    upstreamHeaders.set("Origin", url.origin);
  }

  const isWebSocket = request.headers.get("Upgrade")?.toLowerCase() === "websocket";
  if (isWebSocket) {
    upstreamHeaders.set("Connection", "Upgrade");
    upstreamHeaders.set("Upgrade", "websocket");
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const upstreamResponse = await fetch(upstreamUrl, {
    method: request.method,
    headers: upstreamHeaders,
    body: hasBody ? request.body : undefined,
    redirect: "manual",
  });

  if (upstreamResponse.status === 101 || isWebSocket) {
    return upstreamResponse;
  }

  const cleanHeaders = new Headers();
  for (const [key, value] of upstreamResponse.headers.entries()) {
    const lower = key.toLowerCase();
    if (shouldStripUpstreamHeader(lower)) continue;
    if (lower === "access-control-expose-headers" || lower === "access-control-allow-headers") {
      const sanitized = sanitizeHeaderList(value);
      if (sanitized) cleanHeaders.set(key, sanitized);
      continue;
    }
    cleanHeaders.set(key, value);
  }

  const cors = buildCorsHeaders(request);
  const finalHeaders = applyHeaders(cleanHeaders, {
    ...cors,
    "Cache-Control": "private, no-store, no-cache, must-revalidate",
    "Cross-Origin-Resource-Policy": "same-origin",
  });

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: finalHeaders,
  });
}

async function handleAssetDownload(request: Request, url: URL): Promise<Response> {
  const assetResponse = await env.ASSETS.fetch(request);
  if (!assetResponse.ok) {
    return assetResponse;
  }

  const isHead = request.method === "HEAD";

  if (url.pathname.endsWith(".apk")) {
    const extra: Record<string, string> = {
      "Content-Type": "application/vnd.android.package-archive",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    };
    if (!isHead) {
      extra["Content-Disposition"] = 'attachment; filename="healthkiosk-ng.apk"';
    }
    return new Response(isHead ? null : assetResponse.body, {
      status: assetResponse.status,
      headers: applyHeaders(assetResponse.headers, extra),
    });
  }

  if (url.pathname === "/downloads/app-release.json" || url.pathname === "/build-meta.json") {
    return new Response(isHead ? null : assetResponse.body, {
      status: assetResponse.status,
      headers: applyHeaders(assetResponse.headers, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      }),
    });
  }

  return assetResponse;
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    try {
      if (url.pathname === "/api/health") {
        return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
      }

      if (url.pathname === "/api/supabase" || url.pathname.startsWith("/api/supabase/")) {
        return await handleSupabaseProxy(request, url);
      }

      if (url.pathname.startsWith("/downloads/") || url.pathname === "/build-meta.json") {
        return await handleAssetDownload(request, url);
      }

      return await env.ASSETS.fetch(request);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Gateway request failed";
      console.error(
        JSON.stringify({ event: "worker_fetch_error", path: url.pathname, message }),
      );
      return Response.json(
        { error: "Unable to process request right now." },
        { status: 502 },
      );
    }
  },
} satisfies ExportedHandler;
