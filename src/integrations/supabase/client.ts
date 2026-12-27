import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim();
const browserOrigin =
  typeof window !== 'undefined' && /^https?:/.test(window.location.origin)
    ? window.location.origin
    : 'http://127.0.0.1';

const SUPABASE_GATEWAY_URL = configuredApiBase
  ? `${configuredApiBase.replace(/\/$/, '')}/api/supabase`
  : `${browserOrigin}/api/supabase`;

// Public placeholder token; real upstream credentials are injected server-side by the Worker proxy.
const GATEWAY_SESSION_KEY = 'session-gateway';

export const supabase = createClient<Database>(SUPABASE_GATEWAY_URL, GATEWAY_SESSION_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  },
});
