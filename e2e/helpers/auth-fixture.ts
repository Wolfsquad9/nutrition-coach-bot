/**
 * Reusable Playwright authentication fixtures for coach and athlete roles.
 *
 * Authentication uses the real application login/session mechanism
 * (email/password via /login). No manual login during test runs — the fixture
 * signs in automatically. Sessions are isolated between coach and athlete via
 * separate browser contexts.
 *
 * Each test file that needs seeded data composes `seededE2E` and uses the
 * page fixtures below.
 *
 * Test-only: never imported by application code.
 */

import { test as base, type Browser, type Page } from '@playwright/test';
import { loginAsCoach } from './actions';
import type { TestIdentities } from './test-identities';
import { E2E_PASSWORD } from './test-identities';
import { buildIdentitiesForRun } from './test-identities';
import { seedTestIdentities, type SeedResult } from './seed';
import { cleanupSeededIdentities } from './seed';

export type E2ESeedFixture = {
  seed: SeedResult;
  identities: TestIdentities;
};

/**
 * Seeds deterministic test identities once per worker and cleans up after.
 * Use in a test file:
 *
 *   const test = seededE2E;
 *   test.beforeAll(async ({ seed }) => { // seed resolved by fixture });
 *
 * The `seed` fixture exposes `seed.coachA.identity.email`,
 * `seed.athlete1.identity.email`, `seed.athlete1.clientId`,
 * `seed.athlete1.versionId`, etc.
 */
export const seededE2E = base.extend<E2ESeedFixture>({
  seed: async ({}, use) => {
    const result = await seedTestIdentities(buildIdentitiesForRun());
    await use(result);
    await cleanupSeededIdentities(result.identities);
  },
  identities: async ({ seed }, use) => {
    await use(seed.identities);
  },
});

/** Create an authenticated page for the given email via the real /login flow. */
async function authenticatedPage(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await loginAsCoach(page, email, E2E_PASSWORD);
  return page;
}

/** Page fixture for Coach A (the primary coach). Composes seededE2E. */
export const coachPageFixture = seededE2E.extend<{ coachPage: Page }>({
  coachPage: async ({ browser, seed }, use) => {
    const page = await authenticatedPage(browser, seed.coachA.identity.email);
    await use(page);
    await page.context().close();
  },
});

/** Page fixtures for athletes (athlete1 = primary athlete). Composes seededE2E. */
export const athletePagesFixture = seededE2E.extend<{
  athletePage: Page;
  athlete1Page: Page;
  athlete2Page: Page;
  athleteBPage: Page;
}>({
  athletePage: async ({ browser, seed }, use) => {
    const page = await authenticatedPage(browser, seed.athlete1.identity.email);
    await use(page);
    await page.context().close();
  },
  athlete1Page: async ({ browser, seed }, use) => {
    const page = await authenticatedPage(browser, seed.athlete1.identity.email);
    await use(page);
    await page.context().close();
  },
  athlete2Page: async ({ browser, seed }, use) => {
    const page = await authenticatedPage(browser, seed.athlete2.identity.email);
    await use(page);
    await page.context().close();
  },
  athleteBPage: async ({ browser, seed }, use) => {
    const page = await authenticatedPage(browser, seed.athleteB.identity.email);
    await use(page);
    await page.context().close();
  },
});

/** Page fixture for Coach B (ownership-isolation tests). Composes seededE2E. */
export const coachBPageFixture = seededE2E.extend<{ coachBPage: Page }>({
  coachBPage: async ({ browser, seed }, use) => {
    const page = await authenticatedPage(browser, seed.coachB.identity.email);
    await use(page);
    await page.context().close();
  },
});
