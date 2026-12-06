import { test as base, expect } from '@playwright/test';
import {
  deleteTestClient,
  loginAsCoach,
  openAthleteProfile,
} from './actions';
import {
  generateCoachEmail,
  generateClientEmail,
  generateTestPassword,
} from './test-data';
import { getE2eSupabaseClient } from './supabase';

export const cleanupTest = base.extend<{
  coachEmail: string;
  coachPassword: string;
  clientEmail: string;
  clientPassword: string;
  secondClientEmail: string;
  secondClientPassword: string;
  cleanup: { run: () => Promise<void> };
}>({
  coachEmail: async ({}, use) => {
    await use(generateCoachEmail());
  },
  coachPassword: async ({}, use) => {
    await use(generateTestPassword());
  },
  clientEmail: async ({}, use) => {
    await use(generateClientEmail());
  },
  clientPassword: async ({}, use) => {
    await use(generateTestPassword());
  },
  secondClientEmail: async ({}, use) => {
    await use(generateClientEmail());
  },
  secondClientPassword: async ({}, use) => {
    await use(generateTestPassword());
  },
  cleanup: async ({ browser, coachEmail, coachPassword, clientEmail, secondClientEmail }, use) => {
    let ran = false;
    const run = async () => {
      if (ran) return;
      ran = true;
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      try {
        await loginAsCoach(page, coachEmail, coachPassword);
        await openAthleteProfile(page);
        await expect(
          page.getByRole('heading', { name: /^Athlete profile: /i })
        ).toBeVisible({ timeout: 10_000 }).catch(() => {});
        const deleteButton = page.getByRole('button', { name: /^Delete$/i });
        if (await deleteButton.isVisible().catch(() => false)) {
          await deleteButton.click();
          await expect(
            page.getByRole('heading', { name: 'Delete client' })
          ).toBeVisible();
          await page.getByRole('button', { name: /Delete client/i }).click();
          await expect(
            page.getByRole('heading', { name: 'No clients' })
          ).toBeVisible({ timeout: 10_000 }).catch(() => {});
        }
      } catch (err) {
        // eslint-disable-next-line no-console
        console.warn('[e2e cleanup] could not delete test client:', err);
      } finally {
        await ctx.close();
      }

      // SQL-level fallback: force-delete both tagged users regardless of UI outcome.
      // This is the unmovable safety net for failures that happen before the
      // soft-delete UI is reachable.
      // eslint-disable-next-line no-console
      console.log('[e2e cleanup] attempting SQL fallback for', coachEmail, 'and', clientEmail);
      const supabase = getE2eSupabaseClient();
      const rpc = supabase.rpc.bind(supabase) as unknown as (
        fn: string,
        args: { p_email: string },
      ) => Promise<{ data: unknown; error: { message: string } | null }>;
      for (const email of new Set([coachEmail, clientEmail, secondClientEmail])) {
        const { error } = await rpc('e2e_force_delete_test_user', { p_email: email });
        if (error) throw new Error(`[e2e cleanup] SQL fallback failed for ${email}: ${error.message}`);
        const { data: exists, error: existsError } = await rpc('e2e_test_user_exists', { p_email: email });
        if (existsError) {
          throw new Error(`[e2e cleanup] verification failed for ${email}: ${existsError.message}`);
        }
        if (exists === true) throw new Error(`[e2e cleanup] test user remains after cleanup: ${email}`);
      }
    };
    await use({ run });
    await run();
  },
});