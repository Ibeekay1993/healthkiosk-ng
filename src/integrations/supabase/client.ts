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

// Safe storage adapter for mobile Safari Private Mode, strict browsers, and embedded WebViews
// where direct localStorage access can throw SecurityError or QuotaExceededError.
const memoryStore = new Map<string, string>();
const safeStorage = {
  getItem(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memoryStore.get(key) ?? null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      memoryStore.set(key, value);
    }
  },
  removeItem(key: string): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      memoryStore.delete(key);
    }
  },
};

export const supabase = createClient<Database>(SUPABASE_GATEWAY_URL, GATEWAY_SESSION_KEY, {
  auth: {
    storage: safeStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
