# HealthKiosk NG

Telemedicine, vitals triage, e-prescription fulfillment, diagnostic lab routing, and kiosk coordination platform for Nigeria. Supports patients, doctors, pharmacy partners, diagnostic laboratories, health kiosk partners, delivery riders, and platform administrators across web, Android APK, and iOS/desktop standalone installations.

---

## Architecture & Tech Stack

- **Frontend**: React 18, Vite 7, TypeScript 5.8, Tailwind CSS v3.4, Radix UI
- **Icons**: Inline SVG components via `lucide-react` (`1.5` stroke weight discipline) plus the geometric `HealthKioskMark` brand emblem
- **State & Caching**: TanStack React Query v5 + React Context auth/session timeout guard
- **Edge Gateway & Hosting**: Cloudflare Workers (`cloudflare.config.ts`, `worker/index.ts`) serving static assets and proxying `/api/supabase/*` to keep upstream project URLs, cookies, and API keys out of browser bundles
- **Backend & AI**: Supabase PostgreSQL (RLS + atomic escrow RPCs) and Deno Edge Functions (`gemini`, `ai-doctor-handoff` with Groq + Gemini failover)
- **Mobile**: Capacitor 8 Android runtime (packaged to `/downloads/healthkiosk-ng.apk`) and Safari/Chromium standalone web app for iOS and desktop kiosks
- **Verification**: Vitest v5 unit tests, strict TypeScript (`tsconfig.app/node/worker`), ESLint

---

## Prerequisites

- Node.js v22.18+ and npm
- Java JDK 17+ (`JAVA_HOME`) and Android SDK (only needed for native Android APK builds)
- Authenticated `cf` CLI (`cf auth login`) for Cloudflare Workers builds/deploys
- Authenticated Supabase CLI (`supabase login`) for Edge Function deploys

---

## Development & Verification

```bash
# Install dependencies
npm install

# Run local development server
npm run dev

# Type-check frontend, config, and Cloudflare Worker
npm run typecheck

# Run lint checks
npm run lint

# Run unit tests
npm run test

# Full release verification (typecheck + tests + production Cloudflare bundle)
npm run release:check
```

---

## Deployment & Mobile Builds

### Cloudflare Workers Deployment
Worker secrets (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) are bound privately via Cloudflare Worker secrets (`cf deploy --secrets-file <path>`) and never embedded in client `VITE_*` variables.

```bash
# Build production web + Worker assets
npm run build

# Deploy static assets and Edge proxy Worker to Cloudflare
npx cf deploy --secrets-file <path-to-secrets.json>
```

### Android APK Build
```bash
# Sync built web assets into the Android project
npx cap sync android

# Assemble Android APK
./android/gradlew.bat -p android assembleDebug
```

---

## License

Proprietary - HealthKiosk NG. All rights reserved.
