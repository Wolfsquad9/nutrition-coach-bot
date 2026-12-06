/**
 * E2E environment guard — guarantees tests only ever target loopback Supabase.
 *
 * Imported by every seed/cleanup/auth helper and by specs that touch the DB.
 * Fails closed: throws before any Supabase client is created if the URL is not
 * loopback, so no auth/mutation/cleanup can ever reach a shared or production
 * backend.
 *
 * Test-only: never imported by application code.
 */

import { requireLoopbackSupabaseUrl } from './supabase';

/**
 * Validate that the configured Supabase target is loopback. Returns the URL.
 * Throws with a clear, actionable message otherwise.
 */
export function requireLoopbackSupabase(): string {
  const rawUrl = process.env.VITE_SUPABASE_URL;
  if (!rawUrl) {
    throw new Error(
      '[e2e-env] VITE_SUPABASE_URL is not set. E2E tests require a local ' +
        'Supabase stack (see README "Local E2E setup").',
    );
  }
  return requireLoopbackSupabaseUrl(rawUrl);
}

/**
 * Required E2E env vars. Throws if any are missing (fail-closed).
 */
export function requireE2eEnv(): {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
} {
  const url = requireLoopbackSupabase();
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const missing: string[] = [];
  if (!anonKey) missing.push('VITE_SUPABASE_ANON_KEY');
  if (!serviceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (missing.length) {
    throw new Error(
      `[e2e-env] missing required env vars: ${missing.join(', ')}. ` +
        'Set them in .env (loopback) or .env.test.local. Never point at hosted Supabase.',
    );
  }
  return { url, anonKey, serviceRoleKey };
}
