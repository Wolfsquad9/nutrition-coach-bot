import "dotenv/config";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { Database, Json } from "@/integrations/supabase/types";
import type { MealData } from "@/data/ingredientDatabase";
import { requireE2eEnv } from "./e2e-env";
import type { AthleteIdentity, CoachIdentity, TestIdentity, TestIdentities } from "./test-identities";

let _seedClient: SupabaseClient<Database> | null = null;
function seedClient(): SupabaseClient<Database> {
  if (!_seedClient) {
    const { url, serviceRoleKey } = requireE2eEnv();
    _seedClient = createClient<Database>(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _seedClient;
}

function requireNoError(operation: string, error: { message: string } | null): void {
  if (error) throw new Error(`${operation} failed: ${error.message}`);
}

function buildPlanPayload(): Json {
  const macroTargets = { calories: 2200, protein: 150, carbs: 200, fat: 73 };
  const meals = {
    breakfast: {
      ingredients: [],
      recipeText: "Oatmeal with berries",
      macros: { calories: 500, protein: 25, carbs: 65, fat: 15, fiber: 8 },
    },
    lunch: {
      ingredients: [],
      recipeText: "Grilled chicken salad",
      macros: { calories: 600, protein: 45, carbs: 60, fat: 18, fiber: 6 },
    },
    dinner: {
      ingredients: [],
      recipeText: "Baked salmon with sweet potato",
      macros: { calories: 700, protein: 50, carbs: 60, fat: 28, fiber: 7 },
    },
    snack: {
      ingredients: [],
      recipeText: "Greek yogurt with walnuts",
      macros: { calories: 400, protein: 30, carbs: 15, fat: 12, fiber: 2 },
    },
  } satisfies Record<"breakfast" | "lunch" | "dinner" | "snack", MealData>;
  const totalMacros = Object.values(meals).reduce(
    (total, meal) => ({
      calories: total.calories + meal.macros.calories,
      protein: total.protein + meal.macros.protein,
      carbs: total.carbs + meal.macros.carbs,
      fat: total.fat + meal.macros.fat,
      fiber: total.fiber + (meal.macros.fiber ?? 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  );
  const weeklyPlan = {
    days: Array.from({ length: 7 }, (_, index) => {
      const dayNumber = index + 1;
      return {
        dayNumber,
        dayName: new Date(2026, 0, dayNumber).toLocaleDateString("en-US", { weekday: "long" }),
        plan: {
          dailyPlan: meals,
          totalMacros,
          targetMacros: macroTargets,
          variance: { calories: 0, protein: 0, carbs: 0, fat: 0 },
        },
      };
    }),
    weeklyTotalMacros: {
      calories: totalMacros.calories * 7,
      protein: totalMacros.protein * 7,
      carbs: totalMacros.carbs * 7,
      fat: totalMacros.fat * 7,
      fiber: totalMacros.fiber * 7,
    },
    weeklyTargetMacros: {
      calories: macroTargets.calories * 7,
      protein: macroTargets.protein * 7,
      carbs: macroTargets.carbs * 7,
      fat: macroTargets.fat * 7,
    },
    weeklyVariance: { calories: 0, protein: 0, carbs: 0, fat: 0 },
  };
  return {
    type: "nutrition",
    generatedAt: new Date().toISOString(),
    lockedAt: new Date().toISOString(),
    macroTargets,
    weeklyPlan,
    likedIngredients: [],
    mealVariety: "traditional",
  } satisfies Json;
}

function buildSnapshot(planPayload: Json): Json {
  const mt = (planPayload as { macroTargets?: { calories?: number } }).macroTargets;
  return { identifier: { versionId: "placeholder", lockedAt: new Date().toISOString() },
    weeklyPlan: (planPayload as { weeklyPlan?: unknown }).weeklyPlan,
    metrics: { targetCalories: mt?.calories ?? 2200, proteinGrams: 150, carbsGrams: 200, fatGrams: 73 }, } as unknown as Json;
}

interface SeededAthlete {
  identity: AthleteIdentity; authUserId: string; profileId: string;
  clientId: string; planId: string; versionId: string;
}
interface SeededCoach {
  identity: CoachIdentity; authUserId: string; profileId: string;
}
export interface SeedResult {
  identities: TestIdentities;
  coachA: SeededCoach; athlete1: SeededAthlete; athlete2: SeededAthlete;
  coachB: SeededCoach; athleteB: SeededAthlete;
  supabase: SupabaseClient<Database>;
}

async function seedTestIdentitiesUnsafe(identities: TestIdentities): Promise<SeedResult> {
  const sb = seedClient();
  const { coachA, athlete1, athlete2, coachB, athleteB } = identities;

  async function createAuthUser(identity: Pick<TestIdentity, "email" | "password">): Promise<string> {
    const { data: existing, error: listError } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    requireNoError(`listUsers(${identity.email})`, listError);
    const found = (existing?.users || []).find((u) => u.email === identity.email);
    if (found) {
      const { error: updateError } = await sb.auth.admin.updateUserById(found.id, {
        password: identity.password,
      });
      requireNoError(`updateUser(${identity.email})`, updateError);
      return found.id;
    }
    const { data, error } = await sb.auth.admin.createUser({
      email: identity.email,
      password: identity.password,
      email_confirm: true,
    });
    if (error || !data?.user) throw new Error(`createUser(${identity.email}) failed: ${error?.message}`);
    return data.user.id;
  }

  async function upsertProfileAndRole(userId: string, email: string, fullName: string,
    role: Database["public"]["Enums"]["app_role"], trainerId: string | null = null): Promise<void> {
    const { error: pErr } = await sb.from("profiles").upsert(
      { id: userId, email, full_name: fullName, role, trainer_id: trainerId }, { onConflict: "id" });
    requireNoError(`profiles upsert(${email})`, pErr);
    const { error: rErr } = await sb.from("user_roles").upsert({ user_id: userId, role }, { onConflict: "user_id" });
    requireNoError(`user_roles upsert(${email})`, rErr);
  }

  const coachAAuthId = await createAuthUser(coachA);
  await upsertProfileAndRole(coachAAuthId, coachA.email, coachA.fullName, "trainer");
  const coachAProfileId = coachAAuthId;
  const coachBAuthId = await createAuthUser(coachB);
  await upsertProfileAndRole(coachBAuthId, coachB.email, coachB.fullName, "trainer");
  const coachBProfileId = coachBAuthId;
  const coachAResult: SeededCoach = { identity: coachA, authUserId: coachAAuthId, profileId: coachAProfileId };
  const coachBResult: SeededCoach = { identity: coachB, authUserId: coachBAuthId, profileId: coachBProfileId };

  async function seedAthlete(identity: AthleteIdentity, owningCoach: SeededCoach): Promise<SeededAthlete> {
    const authUserId = await createAuthUser(identity);
    await upsertProfileAndRole(authUserId, identity.email, identity.fullName, "client", owningCoach.profileId);
    const profileId = authUserId;
    const { data: client, error: clientErr } = await sb.from("clients").insert({
      user_profile_id: profileId, created_by: owningCoach.authUserId,
      first_name: identity.fullName.split(" ")[0] || "E2E",
      last_name: identity.fullName.split(" ").slice(1).join(" ") || "Athlete",
      email: identity.email, birth_date: "1995-06-15", gender: "male", weight: 75, height: 175,
      primary_goal: "maintenance", activity_level: "moderately_active", diet_type: "omnivore",
      training_experience: "intermediate", training_frequency: 4,
    }).select("id").single();
    requireNoError(`clients insert(${identity.email})`, clientErr);
    if (!client) throw new Error(`clients insert(${identity.email}) returned no row`);
    const clientId = client.id;
    const planPayload = buildPlanPayload();
    const snapshot = buildSnapshot(planPayload);
    const versionId = randomUUID();
    const idempotencyKey = randomUUID();
    const payloadHash = `e2e-hash-${randomUUID().slice(0, 8)}`;
    (snapshot as { identifier?: { versionId: string; lockedAt?: string } }).identifier = { versionId, lockedAt: new Date().toISOString() };
    const { data: plan, error: planErr } = await sb.from("nutrition_plans").insert({
      client_id: clientId, created_by: owningCoach.authUserId, plan_data: planPayload, status: "active", current_version_id: null,
    }).select("id").single();
    requireNoError(`nutrition_plans insert(${identity.email})`, planErr);
    if (!plan) throw new Error(`nutrition_plans insert(${identity.email}) returned no row`);
    const planId = plan.id;
    const { error: pvErr } = await sb.from("plan_versions").insert({
      id: versionId, plan_id: planId, created_by: owningCoach.authUserId,
      version_number: 1, plan_payload: planPayload, locked_snapshot_json: snapshot,
      payload_hash: payloadHash, idempotency_key: idempotencyKey, archived: false,
    });
    requireNoError(`plan_versions insert(${identity.email})`, pvErr);
    const { error: updErr } = await sb.from("nutrition_plans").update({ current_version_id: versionId }).eq("id", planId);
    requireNoError(`nutrition_plans update current_version_id(${identity.email})`, updErr);
    const today = new Date().toISOString().slice(0, 10);
    const { error: progressError } = await sb.from("client_progress_entries").insert({ client_id: clientId, created_by: authUserId, recorded_on: today,
      weight_kg: 75.5, body_fat_pct: 18.2, nutrition_adherence_pct: 85, notes: "E2E seeded progress entry" });
    requireNoError(`client_progress_entries insert(${identity.email})`, progressError);
    const trainingPlanId = randomUUID();
    const { error: trainingError } = await sb.from("training_plans").insert({ id: trainingPlanId, client_id: clientId, created_by: owningCoach.authUserId,
      plan_data: { name: "E2E Strength Program", objective: "Hypertrophy", duration: 4, frequency: 4, split: "upper_lower", phase: "hypertrophy",
        weeks: [{ weekNumber: 1, sessions: [{ id: "session-1", name: "Upper A", dayNumber: 1 }] }] },
      status: "active", weeks: 4 });
    requireNoError(`training_plans insert(${identity.email})`, trainingError);
    const { error: checkinError } = await sb.from("daily_checkins").insert({ client_id: clientId, created_by: authUserId, checkin_date: today,
      meal_adherence: 4, workout_completed: true, current_weight_kg: 75.5, sleep_hours: 7, water_intake_liters: 2.5, mood: 4, energy_level: 4 });
    requireNoError(`daily_checkins insert(${identity.email})`, checkinError);
    const { error: messageError } = await sb.from("coach_messages").insert({ client_id: clientId, coach_id: owningCoach.authUserId,
      message: "Great work this week! Keep it up.", is_read: false, type: "manual", created_at: new Date().toISOString() });
    requireNoError(`coach_messages insert(${identity.email})`, messageError);
    return { identity, authUserId, profileId, clientId, planId, versionId };
  }

  const athlete1Result = await seedAthlete(identities.athlete1, coachAResult);
  const athlete2Result = await seedAthlete(identities.athlete2, coachAResult);
  const athleteBResult = await seedAthlete(identities.athleteB, coachBResult);
  return { identities, coachA: coachAResult, athlete1: athlete1Result, athlete2: athlete2Result, coachB: coachBResult, athleteB: athleteBResult, supabase: sb };
}

export async function seedTestIdentities(identities: TestIdentities): Promise<SeedResult> {
  try {
    return await seedTestIdentitiesUnsafe(identities);
  } catch (seedError) {
    try {
      await cleanupSeededIdentities(identities);
    } catch (cleanupError) {
      throw new Error(
        `[e2e seed] seeding failed (${String(seedError)}); partial-data cleanup also failed (${String(cleanupError)})`,
      );
    }
    throw seedError;
  }
}

export async function cleanupSeededIdentities(identities: TestIdentities): Promise<void> {
  const sb = seedClient();
  const rpc = sb.rpc.bind(sb) as unknown as (
    fn: string,
    args: { p_email: string },
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
  const emails = [identities.coachA.email, identities.athlete1.email, identities.athlete2.email, identities.coachB.email, identities.athleteB.email];
  for (const email of emails) {
    const { data: users, error: listError } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    requireNoError(`cleanup listUsers(${email})`, listError);
    const user = (users?.users || []).find((candidate) => candidate.email === email);
    if (user) {
      const { error: deleteError } = await sb.auth.admin.deleteUser(user.id);
      if (deleteError) {
        console.warn("[e2e cleanup] auth deletion needs SQL fallback", email, deleteError.message);
      }
    }

    const { error: cleanupError } = await rpc("e2e_force_delete_test_user", { p_email: email });
    requireNoError(`cleanup RPC(${email})`, cleanupError);
    const { data: exists, error: existsError } = await rpc("e2e_test_user_exists", { p_email: email });
    requireNoError(`cleanup verification(${email})`, existsError);
    if (exists === true) throw new Error(`[e2e cleanup] test user remains after cleanup: ${email}`);
  }
}

export async function seedAndIdentities(): Promise<SeedResult> {
  const { buildIdentitiesForRun } = await import("./test-identities");
  const identities = buildIdentitiesForRun();
  return seedTestIdentities(identities);
}