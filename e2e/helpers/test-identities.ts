/**
 * E2E test identities with unique emails and per-account credentials.
 *
 * Every identity is tagged with a unique suffix so parallel test runs and
 * repeated runs cannot collide with each other or with real development data.
 * All emails use the `e2e-test-` prefix so cleanup RPCs can target only this
 * test's data, never a real user.
 */

import { generateTestPassword, uniqueTag } from './test-data';

export interface TestIdentity {
  email: string;
  password: string;
  fullName: string;
  // DB role as stored in user_roles / profiles ('trainer' | 'client' | 'admin')
  dbRole: 'trainer' | 'client';
  // App-facing role ('coach' | 'client')
  appRole: 'coach' | 'client';
}

export interface CoachIdentity extends TestIdentity {
  appRole: 'coach';
  dbRole: 'trainer';
}

export interface AthleteIdentity extends TestIdentity {
  appRole: 'client';
  dbRole: 'client';
  // The coach who owns this athlete
  owningCoachEmail: string;
}

export interface TestIdentities {
  coachA: CoachIdentity;
  athlete1: AthleteIdentity;
  athlete2: AthleteIdentity;
  coachB: CoachIdentity;
  athleteB: AthleteIdentity;
}

/**
 * Build a complete set of test identities tagged with the given suffix
 * (e.g. a timestamp or run id), each with an independent in-memory password.
 */
export function buildIdentities(tag: string): TestIdentities {
  const coachA: CoachIdentity = {
    email: `e2e-test-coach-a-${tag}@example.com`,
    password: generateTestPassword(),
    fullName: 'E2E Coach A',
    dbRole: 'trainer',
    appRole: 'coach',
  };
  const athlete1: AthleteIdentity = {
    email: `e2e-test-client-a-${tag}@example.com`,
    password: generateTestPassword(),
    fullName: 'E2E Athlete 1',
    dbRole: 'client',
    appRole: 'client',
    owningCoachEmail: coachA.email,
  };
  const athlete2: AthleteIdentity = {
    email: `e2e-test-client-b-${tag}@example.com`,
    password: generateTestPassword(),
    fullName: 'E2E Athlete 2',
    dbRole: 'client',
    appRole: 'client',
    owningCoachEmail: coachA.email,
  };
  const coachB: CoachIdentity = {
    email: `e2e-test-coach-b-${tag}@example.com`,
    password: generateTestPassword(),
    fullName: 'E2E Coach B',
    dbRole: 'trainer',
    appRole: 'coach',
  };
  const athleteB: AthleteIdentity = {
    email: `e2e-test-client-other-${tag}@example.com`,
    password: generateTestPassword(),
    fullName: 'E2E Athlete B',
    dbRole: 'client',
    appRole: 'client',
    owningCoachEmail: coachB.email,
  };
  return { coachA, athlete1, athlete2, coachB, athleteB };
}

/**
 * Build identities using the same uniqueTag() convention as the rest of the
 * E2E suite (ISO timestamp). Call once per test file / run.
 */
export function buildIdentitiesForRun(): TestIdentities {
  return buildIdentities(uniqueTag());
}
