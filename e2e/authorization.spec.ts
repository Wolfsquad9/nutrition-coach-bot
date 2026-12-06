import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { expect } from '@playwright/test';
import type { Database } from '@/integrations/supabase/types';
import { seededE2E } from './helpers/auth-fixture';
import type { TestIdentity } from './helpers/test-identities';
import { generateTestPassword } from './helpers/test-data';
import { requireE2eEnv } from './helpers/e2e-env';

const test = seededE2E;

function createActorClient(): SupabaseClient<Database> {
  const { url, anonKey } = requireE2eEnv();
  return createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signIn(identity: Pick<TestIdentity, 'email' | 'password'>): Promise<SupabaseClient<Database>> {
  const client = createActorClient();
  const { error } = await client.auth.signInWithPassword({
    email: identity.email,
    password: identity.password,
  });
  if (error) throw new Error(`Authenticated E2E sign-in failed for ${identity.email}: ${error.message}`);
  return client;
}

function clientInsert(createdBy: string, email: string, userProfileId: string | null = null) {
  return {
    first_name: 'Authorization',
    last_name: 'Test',
    email,
    phone: null,
    user_profile_id: userProfileId,
    created_by: createdBy,
    birth_date: '1990-01-01',
    gender: 'male',
    weight: 75,
    height: 175,
    primary_goal: 'maintenance',
    activity_level: 'moderately_active',
    dietary_restrictions: [],
    allergies: [],
    disliked_foods: [],
    diet_type: 'omnivore',
    medical_conditions: [],
    training_frequency: 3,
    training_experience: 'intermediate',
  };
}

test('[authz] each seeded account has its own password and can sign in', async ({ seed }) => {
  const identities = Object.values(seed.identities);
  expect(new Set(identities.map(({ password }) => password)).size).toBe(identities.length);

  for (const identity of identities) {
    const client = await signIn(identity);
    await client.auth.signOut();
  }
});

test('[authz] client creation and updates respect role and ownership', async ({ seed }) => {
  const coachA = await signIn(seed.coachA.identity);
  const coachB = await signIn(seed.coachB.identity);
  const athlete = await signIn(seed.athlete1.identity);
  const unique = randomUUID();

  const created = await coachA
    .from('clients')
    .insert(clientInsert(seed.coachA.authUserId, `e2e-owned-${unique}@example.com`))
    .select('id, created_by, user_profile_id, created_at, updated_at')
    .single();
  expect(created.error).toBeNull();
  expect(created.data?.created_by).toBe(seed.coachA.authUserId);
  expect(created.data?.user_profile_id).toBeNull();

  const updated = await coachA
    .from('clients')
    .update({ phone: '555-0101' })
    .eq('id', created.data!.id)
    .select('id, phone, created_at, updated_at')
    .single();
  expect(updated.error).toBeNull();
  expect(updated.data?.phone).toBe('555-0101');
  expect(new Date(updated.data!.updated_at).getTime())
    .toBeGreaterThan(new Date(created.data!.updated_at).getTime());

  const attributedToOtherCoach = await coachA
    .from('clients')
    .insert(clientInsert(seed.coachB.authUserId, `e2e-wrong-owner-${unique}@example.com`))
    .select('id')
    .maybeSingle();
  expect(attributedToOtherCoach.error).not.toBeNull();

  const linkedDuringCreate = await coachA
    .from('clients')
    .insert(clientInsert(
      seed.coachA.authUserId,
      `e2e-arbitrary-link-${unique}@example.com`,
      seed.athleteB.authUserId,
    ))
    .select('id')
    .maybeSingle();
  expect(linkedDuringCreate.error).not.toBeNull();

  const linkedByDirectUpdate = await coachA
    .from('clients')
    .update({ user_profile_id: seed.athleteB.authUserId })
    .eq('id', created.data!.id)
    .select('id')
    .maybeSingle();
  expect(linkedByDirectUpdate.error).not.toBeNull();

  const athleteCreate = await athlete
    .from('clients')
    .insert(clientInsert(seed.coachA.authUserId, `e2e-athlete-create-${unique}@example.com`))
    .select('id')
    .maybeSingle();
  expect(athleteCreate.error).not.toBeNull();

  const otherCoachUpdate = await coachB
    .from('clients')
    .update({ phone: '555-0102' })
    .eq('id', created.data!.id)
    .select('id')
    .maybeSingle();
  expect(otherCoachUpdate.error).toBeNull();
  expect(otherCoachUpdate.data).toBeNull();

  const anonymous = createActorClient();
  const anonymousRead = await anonymous
    .from('clients')
    .select('id')
    .eq('id', created.data!.id)
    .maybeSingle();
  expect(anonymousRead.error !== null || anonymousRead.data === null).toBe(true);

  const anonymousInsert = await anonymous
    .from('clients')
    .insert(clientInsert(seed.coachA.authUserId, `e2e-anon-${unique}@example.com`))
    .select('id')
    .maybeSingle();
  expect(anonymousInsert.error).not.toBeNull();
});

test('[authz] admins retain unlinked client administration but cannot bypass invitation linking', async ({ seed }) => {
  const email = `e2e-test-admin-${randomUUID()}@example.com`;
  const password = generateTestPassword();
  let adminUserId: string | null = null;

  try {
    const { data, error } = await seed.supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) throw new Error(`Admin fixture creation failed: ${error?.message}`);
    adminUserId = data.user.id;

    const { error: profileError } = await seed.supabase.from('profiles').upsert({
      id: adminUserId,
      email,
      full_name: 'E2E Admin',
      role: 'admin',
      trainer_id: null,
    });
    if (profileError) throw new Error(`Admin profile setup failed: ${profileError.message}`);

    const { error: roleError } = await seed.supabase.from('user_roles').upsert({
      user_id: adminUserId,
      role: 'admin',
    }, { onConflict: 'user_id' });
    if (roleError) throw new Error(`Admin role setup failed: ${roleError.message}`);

    const admin = await signIn({ email, password });
    const unique = randomUUID();
    const created = await admin
      .from('clients')
      .insert(clientInsert(seed.coachA.authUserId, `e2e-admin-client-${unique}@example.com`))
      .select('id, created_by, user_profile_id')
      .single();
    expect(created.error).toBeNull();
    expect(created.data?.created_by).toBe(seed.coachA.authUserId);
    expect(created.data?.user_profile_id).toBeNull();

    const adminUpdate = await admin
      .from('clients')
      .update({ phone: '555-0103' })
      .eq('id', created.data!.id)
      .select('id, phone')
      .single();
    expect(adminUpdate.error).toBeNull();
    expect(adminUpdate.data?.phone).toBe('555-0103');

    const linkedByDirectUpdate = await admin
      .from('clients')
      .update({ user_profile_id: seed.athleteB.authUserId })
      .eq('id', created.data!.id)
      .select('id')
      .maybeSingle();
    expect(linkedByDirectUpdate.error).not.toBeNull();

    const linkedDuringCreate = await admin
      .from('clients')
      .insert(clientInsert(
        seed.coachA.authUserId,
        `e2e-admin-link-${unique}@example.com`,
        seed.athleteB.authUserId,
      ))
      .select('id')
      .maybeSingle();
    expect(linkedDuringCreate.error).not.toBeNull();
  } finally {
    if (adminUserId) {
      const { error } = await seed.supabase.auth.admin.deleteUser(adminUserId);
      if (error) throw new Error(`Admin fixture cleanup failed: ${error.message}`);
    }
  }
});

test('[authz] check-ins and weekly reviews support owned workflows only', async ({ seed }) => {
  const athlete = await signIn(seed.athlete1.identity);
  const athleteB = await signIn(seed.athleteB.identity);
  const coachA = await signIn(seed.coachA.identity);
  const coachB = await signIn(seed.coachB.identity);
  const today = new Date().toISOString().slice(0, 10);

  const firstCheckin = await athlete
    .from('daily_checkins')
    .upsert({
      client_id: seed.athlete1.clientId,
      created_by: seed.athlete1.authUserId,
      checkin_date: today,
      meal_adherence: 75,
      workout_completed: true,
    }, { onConflict: 'client_id,checkin_date' })
    .select('id, meal_adherence')
    .single();
  expect(firstCheckin.error).toBeNull();

  const updatedCheckin = await athlete
    .from('daily_checkins')
    .upsert({
      client_id: seed.athlete1.clientId,
      created_by: seed.athlete1.authUserId,
      checkin_date: today,
      meal_adherence: 85,
      workout_completed: true,
    }, { onConflict: 'client_id,checkin_date' })
    .select('id, meal_adherence')
    .single();
  expect(updatedCheckin.error).toBeNull();
  expect(updatedCheckin.data?.id).toBe(firstCheckin.data?.id);
  expect(updatedCheckin.data?.meal_adherence).toBe(85);

  const otherClientCheckin = await athlete
    .from('daily_checkins')
    .insert({
      client_id: seed.athleteB.clientId,
      created_by: seed.athlete1.authUserId,
      checkin_date: '2099-12-30',
      meal_adherence: 80,
      workout_completed: false,
    })
    .select('id')
    .maybeSingle();
  expect(otherClientCheckin.error).not.toBeNull();

  const coachReadCheckin = await coachA
    .from('daily_checkins')
    .select('id')
    .eq('id', firstCheckin.data!.id)
    .maybeSingle();
  expect(coachReadCheckin.error).toBeNull();
  expect(coachReadCheckin.data?.id).toBe(firstCheckin.data!.id);

  const coachBCheckin = await coachB
    .from('daily_checkins')
    .insert({
      client_id: seed.athleteB.clientId,
      created_by: seed.coachB.authUserId,
      checkin_date: '2099-12-29',
      meal_adherence: 70,
      workout_completed: true,
    })
    .select('id')
    .single();
  expect(coachBCheckin.error).toBeNull();

  const coachBCheckinUpdate = await coachB
    .from('daily_checkins')
    .update({ meal_adherence: 90 })
    .eq('id', coachBCheckin.data!.id)
    .select('id, meal_adherence')
    .single();
  expect(coachBCheckinUpdate.error).toBeNull();
  expect(coachBCheckinUpdate.data?.meal_adherence).toBe(90);

  const coachAOtherCoachCheckinRead = await coachA
    .from('daily_checkins')
    .select('id')
    .eq('id', coachBCheckin.data!.id)
    .maybeSingle();
  expect(coachAOtherCoachCheckinRead.error !== null || coachAOtherCoachCheckinRead.data === null).toBe(true);

  const coachAOtherCoachCheckinUpdate = await coachA
    .from('daily_checkins')
    .update({ meal_adherence: 10 })
    .eq('id', coachBCheckin.data!.id)
    .select('id')
    .maybeSingle();
  expect(coachAOtherCoachCheckinUpdate.error).toBeNull();
  expect(coachAOtherCoachCheckinUpdate.data).toBeNull();

  const athleteOtherAthleteCheckinRead = await athlete
    .from('daily_checkins')
    .select('id')
    .eq('id', coachBCheckin.data!.id)
    .maybeSingle();
  expect(athleteOtherAthleteCheckinRead.error !== null || athleteOtherAthleteCheckinRead.data === null).toBe(true);

  const athleteOtherAthleteCheckinUpdate = await athlete
    .from('daily_checkins')
    .update({ meal_adherence: 10 })
    .eq('id', coachBCheckin.data!.id)
    .select('id')
    .maybeSingle();
  expect(athleteOtherAthleteCheckinUpdate.error).toBeNull();
  expect(athleteOtherAthleteCheckinUpdate.data).toBeNull();

  const athleteBCheckinRead = await athleteB
    .from('daily_checkins')
    .select('id')
    .eq('id', coachBCheckin.data!.id)
    .maybeSingle();
  expect(athleteBCheckinRead.error).toBeNull();
  expect(athleteBCheckinRead.data?.id).toBe(coachBCheckin.data!.id);

  const otherCoachCheckinRead = await coachB
    .from('daily_checkins')
    .select('id')
    .eq('id', firstCheckin.data!.id)
    .maybeSingle();
  expect(otherCoachCheckinRead.error !== null || otherCoachCheckinRead.data === null).toBe(true);

  const review = await athlete
    .from('weekly_reviews')
    .upsert({
      client_id: seed.athlete1.clientId,
      created_by: seed.athlete1.authUserId,
      week_start_date: '2099-12-28',
      adherence_score: 80,
      wins: 'Consistent check-ins',
    }, { onConflict: 'client_id,week_start_date' })
    .select('id')
    .single();
  expect(review.error).toBeNull();

  const coachNotes = await coachA
    .from('weekly_reviews')
    .update({ coach_notes: 'Keep up the consistency.' })
    .eq('id', review.data!.id)
    .select('id, coach_notes')
    .single();
  expect(coachNotes.error).toBeNull();
  expect(coachNotes.data?.coach_notes).toBe('Keep up the consistency.');

  const athleteBReview = await athleteB
    .from('weekly_reviews')
    .upsert({
      client_id: seed.athleteB.clientId,
      created_by: seed.athleteB.authUserId,
      week_start_date: '2099-12-28',
      adherence_score: 75,
      wins: 'Completed planned workouts',
    }, { onConflict: 'client_id,week_start_date' })
    .select('id')
    .single();
  expect(athleteBReview.error).toBeNull();

  const coachBNotes = await coachB
    .from('weekly_reviews')
    .update({ coach_notes: 'Good progress.' })
    .eq('id', athleteBReview.data!.id)
    .select('id, coach_notes')
    .single();
  expect(coachBNotes.error).toBeNull();
  expect(coachBNotes.data?.coach_notes).toBe('Good progress.');

  const coachAOtherCoachReviewRead = await coachA
    .from('weekly_reviews')
    .select('id')
    .eq('id', athleteBReview.data!.id)
    .maybeSingle();
  expect(coachAOtherCoachReviewRead.error !== null || coachAOtherCoachReviewRead.data === null).toBe(true);

  const coachAOtherCoachReviewUpdate = await coachA
    .from('weekly_reviews')
    .update({ coach_notes: 'Unauthorized note' })
    .eq('id', athleteBReview.data!.id)
    .select('id')
    .maybeSingle();
  expect(coachAOtherCoachReviewUpdate.error).toBeNull();
  expect(coachAOtherCoachReviewUpdate.data).toBeNull();

  const athleteOtherReviewRead = await athlete
    .from('weekly_reviews')
    .select('id')
    .eq('id', athleteBReview.data!.id)
    .maybeSingle();
  expect(athleteOtherReviewRead.error !== null || athleteOtherReviewRead.data === null).toBe(true);

  const athleteOtherReviewUpdate = await athlete
    .from('weekly_reviews')
    .update({ coach_notes: 'Unauthorized note' })
    .eq('id', athleteBReview.data!.id)
    .select('id')
    .maybeSingle();
  expect(athleteOtherReviewUpdate.error).toBeNull();
  expect(athleteOtherReviewUpdate.data).toBeNull();

  const otherCoachUpdate = await coachB
    .from('weekly_reviews')
    .update({ coach_notes: 'Unauthorized note' })
    .eq('id', review.data!.id)
    .select('id')
    .maybeSingle();
  expect(otherCoachUpdate.error).toBeNull();
  expect(otherCoachUpdate.data).toBeNull();

  const anonymous = createActorClient();
  const anonymousCheckin = await anonymous
    .from('daily_checkins')
    .select('id')
    .eq('id', firstCheckin.data!.id)
    .maybeSingle();
  expect(anonymousCheckin.error !== null || anonymousCheckin.data === null).toBe(true);

  const anonymousReview = await anonymous
    .from('weekly_reviews')
    .select('id')
    .eq('id', review.data!.id)
    .maybeSingle();
  expect(anonymousReview.error !== null || anonymousReview.data === null).toBe(true);
});

test('[authz] progress upsert and deletion require client ownership and authorship', async ({ seed }) => {
  const athlete = await signIn(seed.athlete1.identity);
  const athleteB = await signIn(seed.athleteB.identity);
  const coachA = await signIn(seed.coachA.identity);
  const coachB = await signIn(seed.coachB.identity);
  const recordedOn = '2099-12-31';

  const first = await athlete
    .from('client_progress_entries')
    .upsert({
      client_id: seed.athlete1.clientId,
      created_by: seed.athlete1.authUserId,
      recorded_on: recordedOn,
      weight_kg: 72.5,
      notes: 'Initial measurement',
    }, { onConflict: 'client_id,recorded_on' })
    .select('id, weight_kg')
    .single();
  expect(first.error).toBeNull();

  const updated = await athlete
    .from('client_progress_entries')
    .upsert({
      client_id: seed.athlete1.clientId,
      created_by: seed.athlete1.authUserId,
      recorded_on: recordedOn,
      weight_kg: 71.8,
      notes: 'Updated measurement',
    }, { onConflict: 'client_id,recorded_on' })
    .select('id, weight_kg')
    .single();
  expect(updated.error).toBeNull();
  expect(updated.data?.id).toBe(first.data?.id);
  expect(updated.data?.weight_kg).toBe(71.8);

  const wrongClientInsert = await athlete
    .from('client_progress_entries')
    .insert({
      client_id: seed.athleteB.clientId,
      created_by: seed.athlete1.authUserId,
      recorded_on: '2099-12-30',
      weight_kg: 70,
    })
    .select('id')
    .maybeSingle();
  expect(wrongClientInsert.error).not.toBeNull();

  const coachRead = await coachA
    .from('client_progress_entries')
    .select('id')
    .eq('id', updated.data!.id)
    .maybeSingle();
  expect(coachRead.error).toBeNull();
  expect(coachRead.data?.id).toBe(updated.data!.id);

  const otherCoachRead = await coachB
    .from('client_progress_entries')
    .select('id')
    .eq('id', updated.data!.id)
    .maybeSingle();
  expect(otherCoachRead.error !== null || otherCoachRead.data === null).toBe(true);

  const coachBEntry = await coachB
    .from('client_progress_entries')
    .insert({
      client_id: seed.athleteB.clientId,
      created_by: seed.coachB.authUserId,
      recorded_on: '2099-12-29',
      weight_kg: 76,
      notes: 'Coach-entered measurement',
    })
    .select('id')
    .single();
  expect(coachBEntry.error).toBeNull();

  const coachBEntryUpdate = await coachB
    .from('client_progress_entries')
    .update({ weight_kg: 75.5 })
    .eq('id', coachBEntry.data!.id)
    .select('id, weight_kg')
    .single();
  expect(coachBEntryUpdate.error).toBeNull();
  expect(coachBEntryUpdate.data?.weight_kg).toBe(75.5);

  const coachAOtherCoachRead = await coachA
    .from('client_progress_entries')
    .select('id')
    .eq('id', coachBEntry.data!.id)
    .maybeSingle();
  expect(coachAOtherCoachRead.error !== null || coachAOtherCoachRead.data === null).toBe(true);

  const coachAOtherCoachUpdate = await coachA
    .from('client_progress_entries')
    .update({ weight_kg: 50 })
    .eq('id', coachBEntry.data!.id)
    .select('id')
    .maybeSingle();
  expect(coachAOtherCoachUpdate.error).toBeNull();
  expect(coachAOtherCoachUpdate.data).toBeNull();

  const athleteOtherProgressRead = await athlete
    .from('client_progress_entries')
    .select('id')
    .eq('id', coachBEntry.data!.id)
    .maybeSingle();
  expect(athleteOtherProgressRead.error !== null || athleteOtherProgressRead.data === null).toBe(true);

  const athleteOtherProgressUpdate = await athlete
    .from('client_progress_entries')
    .update({ weight_kg: 50 })
    .eq('id', coachBEntry.data!.id)
    .select('id')
    .maybeSingle();
  expect(athleteOtherProgressUpdate.error).toBeNull();
  expect(athleteOtherProgressUpdate.data).toBeNull();

  const crossClientDelete = await athlete
    .from('client_progress_entries')
    .delete()
    .eq('id', coachBEntry.data!.id)
    .select('id');
  expect(crossClientDelete.error).toBeNull();
  expect(crossClientDelete.data).toHaveLength(0);

  const athleteBOwnProgressRead = await athleteB
    .from('client_progress_entries')
    .select('id')
    .eq('id', coachBEntry.data!.id)
    .maybeSingle();
  expect(athleteBOwnProgressRead.error).toBeNull();
  expect(athleteBOwnProgressRead.data?.id).toBe(coachBEntry.data!.id);

  const deleted = await athlete
    .from('client_progress_entries')
    .delete()
    .eq('id', updated.data!.id)
    .select('id')
    .single();
  expect(deleted.error).toBeNull();
  expect(deleted.data?.id).toBe(updated.data!.id);

  const anonymous = createActorClient();
  const anonymousProgress = await anonymous
    .from('client_progress_entries')
    .select('id')
    .eq('client_id', seed.athlete1.clientId)
    .limit(1);
  expect(anonymousProgress.error !== null || anonymousProgress.data?.length === 0).toBe(true);
});
