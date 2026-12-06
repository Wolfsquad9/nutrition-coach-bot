import { expect, type Page } from '@playwright/test';
import {
  TEST_PASSWORD,
  type NewClientInput,
} from './test-data';

/**
 * E2E action helpers. Each function drives a single, atomic UI flow so the
 * test body can read top-to-bottom like a script.
 *
 * Selectors rely on accessible text/role — the codebase has no
 * data-testid convention (see plan: Critical files referenced).
 */

const APP_HEADING = 'FitPlan Pro';

export async function loginAsCoach(
  page: Page,
  email: string,
  password: string = TEST_PASSWORD
): Promise<void> {
  await page.goto('/login');
  // /login redirects away when already authenticated. Only treat as
  // "already logged in" if we land on a protected coach route — not an
  // arbitrary redirect (error page, etc.).
  // page.url() returns an absolute URL (e.g. http://localhost:8080/clients/123),
  // so parse the pathname before matching.
  if (!page.url().includes('/login')) {
    const pathname = new URL(page.url()).pathname;
    const authenticatedRoute =
      pathname.startsWith('/clients/') || pathname === '/';
    if (authenticatedRoute) {
      await waitForNoSpinner(page, 10_000);
      return;
    }
    throw new Error(
      `[loginAsCoach] redirected from /login to unexpected page: ${page.url()}`
    );
  }
  await expect(page.getByRole('heading', { name: APP_HEADING })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: /Sign in/i }).click();
  // After sign-in the coach lands on /clients/<first-client-id> OR / if no
  // clients exist.
  await page.waitForURL(/\/(clients\/|$)/, { timeout: 15_000 });
  await waitForNoSpinner(page, 10_000);
  if (new URL(page.url()).pathname === '/login') {
    const bodyText = await page.locator('body').innerText();
    throw new Error(`[loginAsCoach] sign-in returned to /login: ${bodyText}`);
  }
}

export async function signUpAsCoach(
  page: Page,
  email: string,
  password: string = TEST_PASSWORD
): Promise<void> {
  // Capture console/page errors from navigation onward so CI failures are
  // actionable even if the page never renders the expected heading.
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  await page.goto('/signup');
  try {
    await expect(page.getByRole('heading', { name: APP_HEADING })).toBeVisible();
  } catch (err) {
    // Capture diagnostics before re-throwing so CI failures are actionable.
    const url = page.url();
    const title = await page.title().catch(() => '<unavailable>');
    const bodyText = await page
      .locator('body')
      .textContent()
      .catch(() => '<unavailable>');
    console.error(
      `[signUpAsCoach] heading '${APP_HEADING}' not visible on /signup\n` +
        `  URL: ${url}\n` +
        `  Title: ${title}\n` +
        `  Body text (first 500 chars): ${bodyText.slice(0, 500)}\n` +
        `  Console errors: ${JSON.stringify(consoleErrors)}\n` +
        `  Page errors: ${JSON.stringify(pageErrors)}`
    );
    throw err;
  }
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await expect(page.getByRole('button', { name: /Sign up/i })).toBeEnabled();
  await page.getByRole('button', { name: /Sign up/i }).click();
  // Normal (non-invite) signup routes to /login — the user must sign in
  // explicitly because Supabase does not auto-authenticate after signup.
  await page.waitForURL('/login', { timeout: 15_000 });
  // Now sign in with the same credentials the signup form just submitted.
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: /Sign in/i }).click();
  // After sign-in the coach lands on /clients/<first-client-id> OR / if no
  // clients exist.
  await page.waitForURL(/\/(clients\/|$)/, { timeout: 15_000 });
  // First-load spinner in ProtectedRoute must clear.
  await waitForNoSpinner(page, 10_000);
}

export async function createClient(
  page: Page,
  data: NewClientInput
): Promise<void> {
  await page.goto('/overview');
  await page.getByRole('link', { name: 'Manage athletes', exact: true }).click();
  await page.waitForURL('/athletes');

  // From athlete management, click "New" (or "Create new client" if the list is empty).
  const newButton = page.getByRole('button', {
    name: /^(New|Create new client)$/i,
  });
  await newButton.click();
  await expect(
    page.getByRole('heading', { name: 'New Client' })
  ).toBeVisible();

  await page.locator('#firstName').fill(data.firstName);
  await page.locator('#lastName').fill(data.lastName);
  await page.locator('#email').fill(data.email);
  await page.locator('#birthDate').fill(data.birthDate);
  await page.locator('#weight').fill(data.weight);
  await page.locator('#height').fill(data.height);
  await page.locator('#trainingDays').fill(data.trainingDays);

  await page.getByRole('button', { name: /^Save$/i }).click();
  // "Client saved" toast confirms persistence and the athlete profile appears.
  await expect(
    page.getByText('Client saved', { exact: true }).first()
  ).toBeVisible({ timeout: 10_000 });
  await expect(
    page.getByRole('heading', { name: /^Athlete profile: /i })
  ).toBeVisible();
}

export async function openWorkArea(
  page: Page,
  label: string,
  path: string
): Promise<void> {
  await page.getByRole('link', { name: label, exact: true }).click();
  await page.waitForURL(new RegExp(`/clients/[^/]+/${path}$`));
}

export async function openAthleteProfile(page: Page): Promise<void> {
  const pathname = new URL(page.url()).pathname;
  if (pathname === '/athletes' || /\/clients\/[^/]+\/profile$/.test(pathname)) return;

  await page.getByRole('link', { name: 'Athletes', exact: true }).click();
  await page.waitForURL(/\/(athletes|clients\/[^/]+)$/);
  if (new URL(page.url()).pathname === '/athletes') return;

  await page.getByRole('link', { name: /Manage athlete profile/i }).click();
  await page.waitForURL(/\/clients\/[^/]+\/profile$/);
}

export async function deleteTestClient(page: Page): Promise<void> {
  // Cleanup uses the same UI the user would: profile → Delete → confirm.
  await openAthleteProfile(page);
  const deleteButton = page.getByRole('button', { name: /^Delete$/i });
  // If the client isn't loaded (e.g. test failed before save), bail without erroring.
  if (!(await deleteButton.isVisible().catch(() => false))) return;

  await deleteButton.click();
  await expect(
    page.getByRole('heading', { name: 'Delete client' })
  ).toBeVisible();
  await page.getByRole('button', { name: /Delete client/i }).click();
  // After deletion the app navigates to the client list. Since this test
  // creates exactly one client per run, the page always reaches the empty
  // state. The "Client deleted" toast is optional UI feedback and may
  // disappear before the assertion fires — the "No clients" heading is
  // the deterministic synchronization point.
  await expect(
    page.getByRole('heading', { name: 'No clients' })
  ).toBeVisible({ timeout: 10_000 });
}

export async function waitForNoSpinner(
  page: Page,
  timeoutMs = 5_000
): Promise<void> {
  // Several pages (Checkin, Progress, ProtectedRoute) render a bare
  // <Loader2> with no text. The "loaded" signal is the absence of
  // .animate-spin. assert that within timeoutMs so a hang is caught
  // as a failure, not a silent timeout.
  await expect(page.locator('.animate-spin')).toHaveCount(0, {
    timeout: timeoutMs,
  });
}

export async function preferFirstNIngredients(
  page: Page,
  n: number
): Promise<void> {
  // The Ingredients page renders each ingredient as a row whose name is
  // inside a `.font-medium` div, with two icon-only buttons (X=block, ✓=prefer).
  // We click the prefer button on the first N visible rows in DOM order.
  const rows = page.locator('div:has(> div > div.font-medium)');
  const count = Math.min(n, await rows.count());
  if (count === 0) {
    throw new Error(
      'No ingredient rows found on Ingredients page. Was the page loaded?'
    );
  }
  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    const preferBtn = row.getByRole('button').filter({
      has: page.locator('svg.lucide-check'),
    });
    await preferBtn.click();
    // Tiny pause so the row's border class flips before the next iteration's
    // locator query; robustness measure, not a real wait.
    await page.waitForTimeout(50);
  }
}

/**
 * Full coach-side setup: sign up → create client → generate plan → lock plan
 * → invite client. Returns the invite URL string.
 *
 * This is the shared helper that both coach-flow.spec.ts and
 * client-invite-flow.spec.ts call, so the setup logic lives in one place.
 */
export async function setupLockedClientWithInvite(
  page: Page,
  coachEmail: string,
  clientEmail: string,
  clientData: NewClientInput
): Promise<string> {
  // ---------- 1. Sign up as coach ----------
  await signUpAsCoach(page, coachEmail, TEST_PASSWORD);

  // ---------- 2. Create a new client ----------
  await createClient(page, clientData);

  // ---------- 3. Ingredients work area — prefer 5 liked ingredients ----------
  // (Plan GENERATION happens in the Nutrition work area in step 5; Ingredients
  //  tab only marks preferences — it has no "Generate Full Plan" action in
  //  the current UI. There is no "Generated Plans" heading either.)
  await openWorkArea(page, 'Ingredients', 'ingredients');
  await page.waitForURL(/\/ingredients$/);
  await expect(
    page.getByRole('heading', { name: 'Ingredient Manager' })
  ).toBeVisible();
  await preferFirstNIngredients(page, 5);

  // ---------- 4. Nutrition work area — generate weekly plan ----------
  await openWorkArea(page, 'Nutrition', 'nutrition');
  await page.waitForURL(/\/nutrition$/);
  await expect(
    page.getByRole('heading', { name: /Meal Plan Generation/i })
  ).toBeVisible();

  // Deterministic readiness: wait for the plan state machine to SETTLE.
  // `not.toBeVisible()` on the loading text is NOT a valid signal — Playwright
  // treats a not-yet-mounted element as "not visible", so it can pass before
  // the load has even started, and the subsequent generate click then races the
  // in-flight load. For a freshly created client the settled state is the
  // explicit "No nutrition plan" empty state (rendered only when the load has
  // completed and is no longer loading).
  await expect(
    page.getByRole('heading', { name: 'No nutrition plan' })
  ).toBeVisible({ timeout: 15_000 });

  await page
    .getByRole('button', { name: /^(Weekly Plan|Regenerate)$/i })
    .click();
  await expect(
    page.getByText('Breakfast', { exact: true }).first()
  ).toBeVisible({ timeout: 30_000 });

  // ---------- 5. Lock the plan ----------
  await page.getByRole('button', { name: /^Lock Plan$/i }).click();
  await expect(
    page.getByRole('heading', { name: 'Confirm lock' })
  ).toBeVisible();
  await page.getByRole('button', { name: /Confirm lock/i }).click();
  await expect(page.getByText(/^Locked \(\d+d\)$/i)).toBeVisible({
    timeout: 10_000,
  });

  // ---------- 6. Check-in work area — must not hang ----------
  await openWorkArea(page, 'Check-ins', 'checkin');
  await page.waitForURL(/\/checkin$/);
  await expect(
    page.getByRole('heading', { name: 'Check-in & Follow-up' })
  ).toBeVisible();
  await waitForNoSpinner(page, 5_000);
  await expect(
    page.getByRole('tab', { name: 'Daily Check-in' })
  ).toBeVisible();

  // ---------- 7. Training work area — loads (plan is generated per-client; this
  // journey does not generate one, so the questionnaire is the expected UI) ---
  await openWorkArea(page, 'Training', 'training');
  await page.waitForURL(/\/training$/);
  await expect(
    page.getByRole('heading', { name: 'Training questionnaire' })
  ).toBeVisible({ timeout: 10_000 });

  // ---------- 8. Progress work area — loads ----------
  await openWorkArea(page, 'Progress', 'progress');
  await page.waitForURL(/\/progress$/);
  await expect(
    page.getByRole('heading', { name: /Progress tracking/i })
  ).toBeVisible();
  await waitForNoSpinner(page, 5_000);
  await expect(page.getByText('No records in this range.')).toBeVisible({ timeout: 10_000 });

  // ---------- 9. Invite the athlete from the focused profile ----------
  await openAthleteProfile(page);
  await expect(
    page.getByRole('heading', { name: /^Athlete profile: /i })
  ).toBeVisible();
  await page.getByRole('button', { name: /Invite Client/i }).click();
  await expect(
    page.getByRole('heading', { name: 'Invitation created' })
  ).toBeVisible({ timeout: 15_000 });
  const inviteLink = page
    .locator('div.font-mono')
    .filter({ hasText: /\/signup\?invite=/ });
  await expect(inviteLink).toBeVisible();
  const inviteText = await inviteLink.textContent();
  expect(inviteText).toMatch(/\/signup\?invite=[^"\s]+/);

  // Close the dialog so the Logout button is reachable.
  await page.keyboard.press('Escape');

  return inviteText!.trim();
}