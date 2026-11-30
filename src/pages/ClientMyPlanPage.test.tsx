import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ClientMyPlanPage from './ClientMyPlanPage';
import type { PlanPayload } from '@/services/supabasePlanService';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ clientId: 'client-1', isAuthenticated: true, isLoading: false }),
}));

vi.mock('@/services/supabasePlanService', () => ({
  fetchCurrentPlan: vi.fn(),
}));

vi.mock('@/components/WeeklyMealPlanDisplay', () => ({
  WeeklyMealPlanDisplay: () => <div data-testid="weekly-meal-plan" />,
}));

import { fetchCurrentPlan } from '@/services/supabasePlanService';

const mockFetchPlan = vi.mocked(fetchCurrentPlan);

function renderPage() {
  return render(
    <MemoryRouter>
      <ClientMyPlanPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  const plan: PlanPayload = {
    type: 'nutrition',
    generatedAt: '2026-01-01T00:00:00.000Z',
    macroTargets: { calories: 2100, protein: 150, carbs: 200, fat: 60 },
    weeklyPlan: {
      days: [],
      weeklyTotalMacros: { calories: 2100, protein: 150, carbs: 200, fat: 60 },
      weeklyTargetMacros: { calories: 2100, protein: 150, carbs: 200, fat: 60 },
      weeklyVariance: { calories: 0, protein: 0, carbs: 0, fat: 0 },
    },
    likedIngredients: [],
  };
  mockFetchPlan.mockResolvedValue({
    plan,
    planId: 'plan-1',
    versionId: null,
    createdAt: null,
    snapshot: null,
    payloadHash: null,
    versionNumber: null,
    error: null,
  });
});

describe('ClientMyPlanPage (nutrition-only My Plan — no duplicate training plan)', () => {
  it('renders the nutrition plan and NEVER any training-plan presentation', async () => {
    // NOTE: fetchActiveTrainingPlan / TrainingPlanDisplay are deliberately not
    // mocked/imported. If ClientMyPlanPage still loaded or rendered the training
    // plan, this page would fail to resolve it or would render its labels.
    renderPage();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /My Plan/i })).toBeInTheDocument();
    });
    expect(screen.getByTestId('weekly-meal-plan')).toBeInTheDocument();
    expect(screen.getByText(/Daily Nutrition Targets/i)).toBeInTheDocument();

    // The obsolete "Plan d'entraînement" must not appear on the My Plan page.
    expect(screen.queryByText(/Plan d[''\u2019]Entra/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Training Plan/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Barbell Bench Press/i)).not.toBeInTheDocument();
  });
});

describe('ClientMyPlanPage — meal variety label honesty', () => {
  it('shows the persisted preference when the locked plan records one', async () => {
    mockFetchPlan.mockResolvedValueOnce({
      plan: {
        type: 'nutrition',
        generatedAt: '2026-01-01T00:00:00.000Z',
        macroTargets: { calories: 2100, protein: 150, carbs: 200, fat: 60 },
        weeklyPlan: {
          days: [],
          weeklyTotalMacros: { calories: 2100, protein: 150, carbs: 200, fat: 60 },
          weeklyTargetMacros: { calories: 2100, protein: 150, carbs: 200, fat: 60 },
          weeklyVariance: { calories: 0, protein: 0, carbs: 0, fat: 0 },
        },
        likedIngredients: [],
        mealVariety: 'more',
      },
      planId: 'plan-1',
      versionId: null,
      createdAt: null,
      snapshot: null,
      payloadHash: null,
      versionNumber: null,
      error: null,
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByTestId('meal-variety-badge'))
        .toHaveTextContent('Meal variety: More variety');
    });
  });

  it('shows the Traditional label when that is what was persisted', async () => {
    mockFetchPlan.mockResolvedValueOnce({
      plan: {
        type: 'nutrition',
        generatedAt: '2026-01-01T00:00:00.000Z',
        macroTargets: { calories: 2100, protein: 150, carbs: 200, fat: 60 },
        weeklyPlan: {
          days: [],
          weeklyTotalMacros: { calories: 2100, protein: 150, carbs: 200, fat: 60 },
          weeklyTargetMacros: { calories: 2100, protein: 150, carbs: 200, fat: 60 },
          weeklyVariance: { calories: 0, protein: 0, carbs: 0, fat: 0 },
        },
        likedIngredients: [],
        mealVariety: 'traditional',
      },
      planId: 'plan-1',
      versionId: null,
      createdAt: null,
      snapshot: null,
      payloadHash: null,
      versionNumber: null,
      error: null,
    });

    renderPage();

    await waitFor(() => {
      expect(screen.getByTestId('meal-variety-badge'))
        .toHaveTextContent('Meal variety: Traditional variety');
    });
  });

  it('shows NO preference label when the payload does not record one (legacy plan)', async () => {
    // beforeEach's default fixture carries no mealVariety key.
    renderPage();

    await waitFor(() => {
      expect(screen.getByTestId('weekly-meal-plan')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('meal-variety-badge')).not.toBeInTheDocument();
    expect(screen.queryByText(/Meal variety/i)).not.toBeInTheDocument();
  });
});