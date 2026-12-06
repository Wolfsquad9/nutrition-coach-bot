import { expect } from '@playwright/test';
import { seededE2E } from './helpers/auth-fixture';
import { loginAsCoach } from './helpers/actions';

const test = seededE2E;
test.use({ trace: 'off' });

test('smoke: coach can log in', async ({ page, seed }) => {
  await loginAsCoach(page, seed.coachA.identity.email, seed.coachA.identity.password);
  await expect(page.getByRole('heading', { name: 'Command Center' })).toBeVisible();
});

test('smoke: athlete can log in', async ({ page, seed }) => {
  await loginAsCoach(page, seed.athlete1.identity.email, seed.athlete1.identity.password);
  await expect(page.getByRole('heading', { name: 'My Plan' })).toBeVisible();
});

test('smoke: command center loads', async ({ page, seed }) => {
  await loginAsCoach(page, seed.coachA.identity.email, seed.coachA.identity.password);
  await expect(page.getByRole('heading', { name: 'Command Center' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Manage athletes' })).toBeVisible();
});

test('smoke: coach navigation loads', async ({ page, seed }) => {
  await loginAsCoach(page, seed.coachA.identity.email, seed.coachA.identity.password);
  await expect(page.getByRole('heading', { name: 'Command Center' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Overview' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Athletes', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Nutrition' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Training' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Progress' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Review' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Check-ins' })).toBeVisible();
});

test('smoke: coach navigates to athlete overview', async ({ page, seed }) => {
  await loginAsCoach(page, seed.coachA.identity.email, seed.coachA.identity.password);
  await expect(page.getByRole('link', { name: 'Manage athletes' })).toBeVisible();
  await page.getByRole('link', { name: 'Manage athletes' }).click();
  await expect(page).toHaveURL('/athletes');
});
