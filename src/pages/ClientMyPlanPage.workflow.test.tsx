import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import ClientMyPlanPage from './ClientMyPlanPage';
import type { PlanPayload } from '@/services/supabasePlanService';

const mocks = vi.hoisted(() => ({
  fetchCurrentPlan: vi.fn(),
  getMealCompletions: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ clientId: 'client-a', isAuthenticated: true, isLoading: false }),
}));
vi.mock('@/services/supabasePlanService', () => ({
  fetchCurrentPlan: mocks.fetchCurrentPlan,
}));
vi.mock('@/services/checkin/mealCompletionService', () => ({
  getMealCompletions: mocks.getMealCompletions,
  upsertMealCompletion: vi.fn(),
}));
vi.mock('@/components/WeeklyMealPlanDisplay', () => ({
  WeeklyMealPlanDisplay: () => null,
}));

function CurrentPath() {
  const location = useLocation();
  return <output data-testid="current-path">{location.pathname}</output>;
}

describe('ClientMyPlanPage workflow navigation', () => {
  beforeEach(() => {
    mocks.fetchCurrentPlan.mockResolvedValue({
      plan: {
        type: 'nutrition',
        generatedAt: '2026-01-01T00:00:00.000Z',
        macroTargets: { calories: 2000, protein: 120, carbs: 200, fat: 60 },
        weeklyPlan: {
          days: [],
          weeklyTotalMacros: { calories: 0, protein: 0, carbs: 0, fat: 0 },
          weeklyTargetMacros: { calories: 0, protein: 0, carbs: 0, fat: 0 },
          weeklyVariance: { calories: 0, protein: 0, carbs: 0, fat: 0 },
        },
        likedIngredients: [],
      } satisfies PlanPayload,
      planId: 'plan-a',
      versionId: 'version-a',
      createdAt: '2026-01-01T00:00:00.000Z',
      snapshot: null,
      payloadHash: null,
      versionNumber: 1,
      error: null,
    });
    mocks.getMealCompletions.mockResolvedValue({ completions: [], error: null });
  });

  it('opens training through client-side navigation', async () => {
    render(
      <MemoryRouter initialEntries={['/my-plan']}>
        <ClientMyPlanPage />
        <CurrentPath />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('link', { name: /open training/i }));

    expect(screen.getByTestId('current-path')).toHaveTextContent('/train');
  });
});
