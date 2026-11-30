import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { Client } from '@/types';
import { CoachWorkspaceHeader } from './CoachWorkspaceHeader';

const client = {
  id: 'client-a',
  firstName: 'Alex',
  lastName: 'Morgan',
  email: 'alex@example.com',
  phone: '',
  birthDate: '1995-06-15',
  gender: 'male',
  age: 31,
  height: 175,
  weight: 75,
  activityLevel: 'moderately_active',
  primaryGoal: 'maintenance',
  trainingExperience: 'intermediate',
  trainingDaysPerWeek: 4,
  dietType: 'omnivore',
  mealsPerDay: 4,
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

describe('CoachWorkspaceHeader', () => {
  it('keeps the active athlete and work area visible', () => {
    render(
      <MemoryRouter>
        <CoachWorkspaceHeader
          clients={[client]}
          activeClient={client}
          activeClientId={client.id}
          activeAreaLabel="Nutrition"
          attentionCount={2}
          isLoadingAttention={false}
          onClientChange={vi.fn()}
          onOpenClientContext={vi.fn()}
          onOpenAttention={vi.fn()}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Alex Morgan/ })).toBeInTheDocument();
    expect(screen.getByText('Nutrition')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2 review actions' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Select athlete' })).toBeInTheDocument();
  });

  it('opens the client context and attention layers', () => {
    const onOpenClientContext = vi.fn();
    const onOpenAttention = vi.fn();
    const onLogout = vi.fn();

    render(
      <MemoryRouter>
        <CoachWorkspaceHeader
          clients={[client]}
          activeClient={client}
          activeClientId={client.id}
          activeAreaLabel="Training"
          attentionCount={0}
          isLoadingAttention={false}
          onClientChange={vi.fn()}
          onOpenClientContext={onOpenClientContext}
          onOpenAttention={onOpenAttention}
          onLogout={onLogout}
        />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Athlete context' }));
    fireEvent.click(screen.getByRole('button', { name: '0 review actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));

    expect(onOpenClientContext).toHaveBeenCalledOnce();
    expect(onOpenAttention).toHaveBeenCalledOnce();
    expect(onLogout).toHaveBeenCalledOnce();
    expect(screen.getAllByRole('button', { name: 'Log out' })).toHaveLength(1);
  });
});
