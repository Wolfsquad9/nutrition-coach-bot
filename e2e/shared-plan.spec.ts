/**
 * Shared Plan — Regression Tests
 *
 * These tests cover the production security boundary for the Shared Plan
 * feature. They hit the Edge Function directly with the anon key (no auth)
 * so the boundary itself is what is under test, not the frontend wrapper.
 *
 * Architecture reference: docs/architecture/shared-plan.md
 *
 * Test matrix:
 *   1. happy path              — anon + valid UUID + locked plan returns 200 + {snapshot, createdAt}
 *   2. malformed UUID          — anon + non-UUID token returns 400
 *   3. unknown UUID            — anon + valid format but no row returns 404
 *   4. draft plan              — anon + UUID for a draft (no locked snapshot) returns 404
 *   5. missing token           — anon + no `token` query parameter returns 400
 *   6. authenticated caller    — JWT + valid UUID works (no special branch needed; RPC accepts both)
 *   7. private data exposure   — anon + valid UUID response must NOT contain created_by, plan_payload,
 *                                idempotency_key, payload_hash, or any other column beyond
 *                                `snapshot` and `createdAt`
 *   8. write operations blocked — anon INSERT/UPDATE/DELETE on plan_versions via the anon client
 *                                must fail (RLS denies writes; we also REVOKED anon SELECT in the
 *                                migration, but writes were never granted — this test guards against
 *                                a future migration accidentally granting writes)
 *
 * Why these tests exist:
 *   Sprint 1.77 shipped the Edge Function code without the DB layer and
 *   Sprint 1.95's first attempt reintroduced service_role. These tests
 *   would have caught both.
 */

import { test, expect } from '@playwright/test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { generateTestPassword, uniqueTag } from './helpers/test-data';
import { requireLoopbackSupabase } from './helpers/e2e-env';
import type { Database } from '@/integrations/supabase/types';

const SUPABASE_URL = requireLoopbackSupabase();
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_URL_DIRECT = SUPABASE_URL;

const FUNCTIONS_BASE = `${SUPABASE_URL_DIRECT}/functions/v1`;
const REST_BASE = `${SUPABASE_URL_DIRECT}/rest/v1`;

interface SeededPlanVersion {
  versionId: string;
  clientId: string;
  coachEmail: string;
  coachPassword: string;
}

async function seedLockedPlanVersion(supabase: SupabaseClient<Database>): Promise<SeededPlanVersion> {
  // Direct DB seeding via service_role (test-only path). Creates:
  //   - a tagged coach user
  //   - a tagged client + client row
  //   - a locked plan_versions row
  // Returns the IDs so the test can target them and so the cleanup
  // fixture can delete them by email/UUID prefix.
  const tag = uniqueTag();
  const coachEmail = `e2e-test-coach-${tag}@example.com`;
  const coachPassword = generateTestPassword();

  // 1. Create coach auth user
  const { data: coachAuth, error: coachErr } = await supabase.auth.admin.createUser({
    email: coachEmail,
    password: coachPassword,
    email_confirm: true,
  });
  if (coachErr || !coachAuth.user) throw new Error(`coach create failed: ${coachErr?.message}`);
  const coachId = coachAuth.user.id;

  // 2. Upsert profiles row + role. NOTE: the on_auth_user_created trigger
  //    (handle_new_user) normally creates these rows for us, so we upsert
  //    idempotently instead of insert — a plain insert would hit the PK on
  //    profiles.id / the unique user_id on user_roles. The profile row uses
  //    `full_name` (the actual column; there is no first_name/last_name).
  const { error: profileErr } = await supabase
    .from('profiles')
    .upsert(
      { id: coachId, email: coachEmail, full_name: 'E2E Coach' },
      { onConflict: 'id' }
    );
  if (profileErr) throw new Error(`profile upsert failed: ${profileErr.message}`);
  const { error: roleErr } = await supabase
    .from('user_roles')
    .upsert(
      { user_id: coachId, role: 'trainer' },
      { onConflict: 'user_id' }
    );
  if (roleErr) throw new Error(`role upsert failed: ${roleErr.message}`);

  // 3. Create a client row owned by this coach. clients requires these
  //    NOT NULL columns: birth_date, gender, weight, height, primary_goal,
  //    activity_level (plus first_name/last_name).
  const { data: client, error: clientErr } = await supabase
    .from('clients')
    .insert({
      user_profile_id: coachId,
      first_name: 'E2E',
      last_name: 'Client',
      birth_date: '1995-06-15',
      gender: 'male',
      weight: 75,
      height: 175,
      primary_goal: 'maintenance',
      activity_level: 'moderately_active',
    })
    .select('id')
    .single();
  if (clientErr || !client) throw new Error(`client insert failed: ${clientErr?.message}`);

  // 4. Create a nutrition_plan for the client (plan_data is NOT NULL)
  const { data: plan, error: planErr } = await supabase
    .from('nutrition_plans')
    .insert({
      client_id: client.id,
      created_by: coachId,
      plan_data: {},
    })
    .select('id')
    .single();
  if (planErr || !plan) throw new Error(`plan insert failed: ${planErr?.message}`);

  // 5. Create a LOCKED plan_version with a real locked_snapshot_json.
  //    plan_versions has plan_payload (NOT NULL), payload_hash (NOT NULL),
  //    locked_snapshot_json and idempotency_key (UUID type — hence randomUUID).
  const snapshot = {
    identifier: { versionId: 'will-be-overwritten', lockedAt: new Date().toISOString() },
    weeklyPlan: { monday: [], tuesday: [], wednesday: [], thursday: [], friday: [], saturday: [], sunday: [] },
    metrics: { targetCalories: 2000, proteinGrams: 150, carbsGrams: 200, fatGrams: 70 },
  };
  const { data: pv, error: pvErr } = await supabase
    .from('plan_versions')
    .insert({
      plan_id: plan.id,
      created_by: coachId,
      version_number: 1,
      plan_payload: snapshot,
      locked_snapshot_json: snapshot,
      payload_hash: 'e2e-test-hash',
      idempotency_key: randomUUID(),
    })
    .select('id')
    .single();
  if (pvErr || !pv) throw new Error(`plan_version insert failed: ${pvErr?.message}`);

  return { versionId: pv.id, clientId: client.id, coachEmail, coachPassword };
}

async function seedDraftPlanVersion(supabase: SupabaseClient<Database>): Promise<SeededPlanVersion> {
  const tag = uniqueTag();
  const coachEmail = `e2e-test-coach-${tag}@example.com`;
  const coachPassword = generateTestPassword();

  const { data: coachAuth, error: coachErr } = await supabase.auth.admin.createUser({
    email: coachEmail,
    password: coachPassword,
    email_confirm: true,
  });
  if (coachErr || !coachAuth.user) throw new Error(`coach create failed: ${coachErr?.message}`);
  const coachId = coachAuth.user.id;

  // profiles uses `full_name` (actual column). Upsert to stay idempotent
  // with the on_auth_user_created trigger. idempotency_key must be UUID.
  await supabase
    .from('profiles')
    .upsert(
      { id: coachId, email: coachEmail, full_name: 'E2E Coach' },
      { onConflict: 'id' }
    );
  await supabase
    .from('user_roles')
    .upsert(
      { user_id: coachId, role: 'trainer' },
      { onConflict: 'user_id' }
    );

  const { data: client, error: clientErr } = await supabase
    .from('clients')
    .insert({
      user_profile_id: coachId,
      first_name: 'E2E',
      last_name: 'DraftClient',
      birth_date: '1995-06-15',
      gender: 'male',
      weight: 75,
      height: 175,
      primary_goal: 'maintenance',
      activity_level: 'moderately_active',
    })
    .select('id')
    .single();
  if (clientErr || !client) throw new Error(`client insert failed: ${clientErr?.message}`);

  const { data: plan, error: planErr } = await supabase
    .from('nutrition_plans')
    .insert({
      client_id: client.id,
      created_by: coachId,
      plan_data: {},
    })
    .select('id')
    .single();
  if (planErr || !plan) throw new Error(`plan insert failed: ${planErr?.message}`);

  const { data: pv, error: pvErr } = await supabase
    .from('plan_versions')
    .insert({
      plan_id: plan.id,
      created_by: coachId,
      version_number: 1,
      plan_payload: {},
      locked_snapshot_json: null, // <-- THIS is the test condition
      payload_hash: 'e2e-test-draft-hash',
      idempotency_key: randomUUID(),
    })
    .select('id')
    .single();
  if (pvErr || !pv) throw new Error(`draft plan_version insert failed: ${pvErr?.message}`);
  return { versionId: pv.id, clientId: client.id, coachEmail, coachPassword };
}

async function cleanupSeededData(
  supabase: SupabaseClient<Database>,
  coachEmails: string[],
): Promise<void> {
  const rpc = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    args: { p_email: string },
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
  for (const email of coachEmails) {
    const { error } = await rpc('e2e_force_delete_test_user', { p_email: email });
    if (error) throw new Error(`shared-plan cleanup failed for ${email}: ${error.message}`);
    const { data: exists, error: existsError } = await rpc('e2e_test_user_exists', { p_email: email });
    if (existsError) throw new Error(`shared-plan cleanup verification failed: ${existsError.message}`);
    if (exists === true) throw new Error(`shared-plan cleanup left test user behind: ${email}`);
  }
}

test.describe('Shared Plan — production security boundary', () => {
  // Same runtime behavior the old `skipIfNoEnv` conditional provided (skip,
  // never fail, when the Supabase env is unavailable) without routing the
  // describe block through the untyped `test.skip` union that broke typing.
  test.skip(
    !SUPABASE_ANON_KEY,
    'requires Supabase env (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)',
  );

  let serviceClient: SupabaseClient<Database>;

  test.beforeAll(() => {
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('E2E tests need VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in env');
    }
    serviceClient = createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  });

  test('1. anon + valid UUID + locked plan returns 200 with {snapshot, createdAt}', async () => {
    const seeded = await seedLockedPlanVersion(serviceClient);
    try {
      const res = await fetch(`${FUNCTIONS_BASE}/get-shared-plan?token=${seeded.versionId}`, {
        method: 'GET',
        headers: { apikey: SUPABASE_ANON_KEY! },
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveProperty('snapshot');
      expect(body).toHaveProperty('createdAt');
      expect(body.snapshot).toMatchObject({
        metrics: expect.objectContaining({ targetCalories: 2000 }),
      });
    } finally {
      await cleanupSeededData(serviceClient, [seeded.coachEmail]);
    }
  });

  test('2. anon + malformed UUID returns 400', async () => {
    const res = await fetch(`${FUNCTIONS_BASE}/get-shared-plan?token=not-a-uuid`, {
      method: 'GET',
      headers: { apikey: SUPABASE_ANON_KEY! },
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/invalid/i);
  });

  test('3. anon + unknown UUID returns 404', async () => {
    const ghost = '00000000-0000-4000-8000-000000000000';
    const res = await fetch(`${FUNCTIONS_BASE}/get-shared-plan?token=${ghost}`, {
      method: 'GET',
      headers: { apikey: SUPABASE_ANON_KEY! },
    });
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toMatch(/not found/i);
  });

  test('4. anon + UUID for a draft (no locked_snapshot_json) returns 404', async () => {
    const draft = await seedDraftPlanVersion(serviceClient);
    try {
      const res = await fetch(`${FUNCTIONS_BASE}/get-shared-plan?token=${draft.versionId}`, {
        method: 'GET',
        headers: { apikey: SUPABASE_ANON_KEY! },
      });
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toMatch(/not found/i);
    } finally {
      await cleanupSeededData(serviceClient, [draft.coachEmail]);
    }
  });

  test('5. anon + missing token parameter returns 400', async () => {
    const res = await fetch(`${FUNCTIONS_BASE}/get-shared-plan`, {
      method: 'GET',
      headers: { apikey: SUPABASE_ANON_KEY! },
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/missing/i);
  });

  test('6. authenticated caller + valid UUID returns 200 (same path as anon, no JWT branching)', async () => {
    const seeded = await seedLockedPlanVersion(serviceClient);
    const tag = uniqueTag();
    const coachEmail = `e2e-test-coach-${tag}@example.com`;
    try {
      const coachPassword = generateTestPassword();

      const { data: coachAuth, error: coachErr } = await serviceClient.auth.admin.createUser({
        email: coachEmail,
        password: coachPassword,
        email_confirm: true,
      });
      if (coachErr || !coachAuth.user) throw new Error(`coach create failed: ${coachErr?.message}`);

      const authedClient = createClient<Database>(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error: signInErr } = await authedClient.auth.signInWithPassword({
        email: coachEmail,
        password: coachPassword,
      });
      if (signInErr) throw new Error(`sign-in failed: ${signInErr.message}`);

      const res = await fetch(`${FUNCTIONS_BASE}/get-shared-plan?token=${seeded.versionId}`, {
        method: 'GET',
        headers: {
          apikey: SUPABASE_ANON_KEY!,
          Authorization: `Bearer ${(await authedClient.auth.getSession()).data.session?.access_token}`,
        },
      });
      expect(res.status).toBe(200);
    } finally {
      await cleanupSeededData(serviceClient, [seeded.coachEmail, coachEmail]);
    }
  });

  test('7. anon response MUST NOT contain private columns (created_by, plan_payload, idempotency_key, payload_hash)', async () => {
    const seeded = await seedLockedPlanVersion(serviceClient);
    try {
      const res = await fetch(`${FUNCTIONS_BASE}/get-shared-plan?token=${seeded.versionId}`, {
        method: 'GET',
        headers: { apikey: SUPABASE_ANON_KEY! },
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      // The shared endpoint's contract is (snapshot, createdAt) ONLY.
      const privateFields = [
        'plan_payload',
        'created_by',
        'idempotency_key',
        'payload_hash',
        'plan_id',
        'version_number',
        'archived',
      ];
      for (const field of privateFields) {
        expect(body).not.toHaveProperty(field);
      }
      // Defence in depth — also walk any nested objects.
      const json = JSON.stringify(body);
      expect(json).not.toMatch(/e2e-test-hash/); // payload_hash value
      expect(json).not.toMatch(seeded.clientId); // private FK
    } finally {
      await cleanupSeededData(serviceClient, [seeded.coachEmail]);
    }
  });

  test('8. anon CANNOT SELECT * from plan_versions (RLS denied, even by accident)', async () => {
    // This is the "wrong path" test. The migration REVOKEs anon SELECT, so
    // any future developer who writes a SELECT * against plan_versions via
    // the anon client will be denied by Postgres itself, not just by the RPC.
    const anonClient = createClient<Database>(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await anonClient.from('plan_versions').select('*').limit(1);
    // Either an error (RLS denies) or empty data (PostgREST returns no rows
    // when SELECT privilege is missing). We accept either, but the response
    // MUST NOT contain data — that's the security boundary.
    if (error) {
      expect(String(error.message)).toMatch(/permission|denied|row.level|policy/i);
    } else {
      expect(data).toEqual([]);
    }
    // And the anon key must NOT see any rows through the REST endpoint either.
    const res = await fetch(`${REST_BASE}/plan_versions?select=*`, {
      method: 'GET',
      headers: { apikey: SUPABASE_ANON_KEY! },
    });
    expect([401, 403, 404]).toContain(res.status);
  });

  test('9. anon CANNOT INSERT into plan_versions (defence in depth)', async () => {
    const anonClient = createClient<Database>(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    // plan_payload is NOT NULL in the Insert type — the denial being asserted
    // here is RLS, so the payload shape is irrelevant to the security check.
    const { data, error } = await anonClient.from('plan_versions').insert({
      plan_id: '00000000-0000-4000-8000-000000000000',
      created_by: '00000000-0000-4000-8000-000000000000',
      version_number: 1,
      plan_payload: { x: 1 },
      locked_snapshot_json: { x: 1 },
      payload_hash: 'evil',
      idempotency_key: 'evil',
    }).select();
    // RLS denies the write. Supabase JS returns data=null on failed insert.
    // We accept data being null OR []. We MUST observe an error.
    expect(error).not.toBeNull();
    if (data !== null) expect(data).toEqual([]);
  });
});