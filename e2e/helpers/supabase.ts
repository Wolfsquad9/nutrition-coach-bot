import { createClient } from '@supabase/supabase-js';

let _e2eClient: ReturnType<typeof createClient> | null = null;

export function requireLoopbackSupabaseUrl(rawUrl: string | undefined): string {
  if (!rawUrl) {
    throw new Error(
      '[e2e] no Supabase URL is configured. ' +
        'Refusing to fall back to production variables.'
    );
  }
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('[e2e] unparseable Supabase URL. Refusing to proceed.');
  }
  const loopbackHosts = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !loopbackHosts.has(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      '[e2e] refusing a non-loopback or malformed Supabase URL. ' +
        'Point the test env at the local Supabase stack.'
    );
  }
  // Sanitized: hostname only, never credentials or full URL.
  console.log(`[e2e] preflight target host: ${url.hostname}`);
  return rawUrl;
}

/**
 * Legacy hosted E2E keeps its configured target. Local E2E sets the flag and
 * therefore fails closed before creating any Supabase client.
 */
export function assertMealVarietyLoopbackTarget(rawUrl: string | undefined): string {
  if (process.env.MEAL_VARIETY_E2E !== '1') return rawUrl ?? '';
  return requireLoopbackSupabaseUrl(rawUrl);
}

/**
 * Fresh, unauthenticated Supabase client for E2E test cleanup.
 *
 * Built independently of the app's singleton (src/integrations/supabase/client.ts)
 * so the cleanup fixture never inherits a signed-in user from the page
 * under test. Calls fire as the `anon` role, which is why the safety-net
 * RPCs (public.e2e_force_delete_test_user, public.e2e_test_user_exists)
 * are granted to `anon, authenticated` — see the migration for context.
 */
export function getE2eSupabaseClient() {
  if (_e2eClient) return _e2eClient;
  const url = assertMealVarietyLoopbackTarget(process.env.VITE_SUPABASE_URL);
  // E2E cleanup RPCs delete from auth.users, which is RLS-restricted. An anon
  // key cannot do this. The service_role key is the only valid credential for
  // privileged cleanup. It must come from a serverside env var, never from a
  // Vite client variable (VITE_* variables are embedded in browser bundles
  // and exposed to the front end).
  // FAIL-CLOSED: throw immediately on missing service-role key. There is no
  // silent fallback to the anon key, because an anon key cannot execute
  // privileged cleanup RPCs and would silently break cleanup.
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error(
      '[E2E cleanup] missing service role key: set SUPABASE_SERVICE_ROLE_KEY in the test environment ' +
        '(e.g. .env.test.local). Running E2E cleanup without the service role ' +
        'key is not supported.',
    );
  }
  _e2eClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return _e2eClient;
}
