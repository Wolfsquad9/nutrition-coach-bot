import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { Client } from '@/types';
import AthleteWorkspacePage from './AthleteWorkspacePage';

const mocks = vi.hoisted(() => ({
  useAppLayout: vi.fn(),
}));

vi.mock('@/hooks/useAppLayout', () => ({ useAppLayout: mocks.useAppLayout }));
vi.mock('@/components/ProgressTracker', () => ({ ProgressTracker: () => <div>Recorded progress preview</div> }));

const client = {
  id: 'client-a',
  firstName: 'Alex',
  lastName: 'Morgan',
  email: 'alex@example.com',
  phone: '',
  birthDate: '1995-06-15',
  gender: 'male',
  height: 175,
  weight: 75,
  activityLevel: 'moderately_active',
  primaryGoal: 'maintenance',
  targetWeight: 74,
  dietType: 'omnivore',
  mealsPerDay: 4,
  trainingDaysPerWeek: 4,
  intolerances: [],
  allergies: [],
  dislikedFoods: [],
  medicalConditions: [],
  medications: [],
  injuries: [],
  hasRedFlags: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
} satisfies Client;

function CurrentPath() {
  const { pathname } = useLocation();
  return <output data-testid="current-path">{pathname}</output>;
}

describe('AthleteWorkspacePage', () => {
  beforeEach(() => {
    mocks.useAppLayout.mockReturnValue({
      activeClient: client,
      activeClientId: client.id,
      reviewQueue: {
        status: 'ready',
        queue: {
          needsDecision: [{
            clientId: client.id,
            clientName: 'Alex Morgan',
            reviewStatus: 'review_required',
            decisionStatus: 'needed',
            decisionAction: null,
            reviewDate: '2026-10-10',
          }],
          resolved: [],
        },
        error: null,
      },
    });
  });

  it('shows persisted review context and direct links to the athlete work areas', () => {
    render(
      <MemoryRouter initialEntries={[`/clients/${client.id}`]}>
        <AthleteWorkspacePage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Alex Morgan/ })).toBeInTheDocument();
    expect(screen.getByText('Decision needed')).toBeInTheDocument();
    expect(screen.getByText(/Review required · Review date 2026-10-10/)).toBeInTheDocument();
    expect(screen.getByText('Recorded progress preview')).toBeInTheDocument();

    const workAreas = screen.getByRole('navigation', { name: 'Athlete work areas' });
    for (const [label, path] of [
      ['Nutrition', 'nutrition'],
      ['Training', 'training'],
      ['Check-ins', 'checkin'],
      ['Progress', 'progress'],
      ['Review', 'review'],
    ]) {
      expect(within(workAreas).getByRole('link', { name: label })).toHaveAttribute(
        'href',
        `/clients/${client.id}/${path}`,
      );
    }
  });

  it('routes profile management to its focused page while retaining the workspace route', () => {
    render(
      <MemoryRouter initialEntries={[`/clients/${client.id}`]}>
        <Routes>
          <Route path="/clients/:clientId" element={<AthleteWorkspacePage />} />
          <Route path="/clients/:clientId/profile" element={<div>Athlete profile management</div>} />
        </Routes>
        <CurrentPath />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('link', { name: /manage athlete profile/i }));

    expect(screen.getByText('Athlete profile management')).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent(`/clients/${client.id}/profile`);
  });

  it('does not fabricate review status when the authoritative queue fails', () => {
    mocks.useAppLayout.mockReturnValue({
      activeClient: client,
      activeClientId: client.id,
      reviewQueue: { status: 'error', queue: null, error: 'network unavailable' },
    });

    render(
      <MemoryRouter initialEntries={[`/clients/${client.id}`]}>
        <AthleteWorkspacePage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Review status unavailable: network unavailable');
    expect(screen.queryByText('Decision needed')).not.toBeInTheDocument();
  });
});
