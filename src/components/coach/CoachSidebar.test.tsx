import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { Client } from '@/types';
import { CoachSidebar } from './CoachSidebar';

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

function renderSidebar(collapsed = false) {
  return render(
    <MemoryRouter initialEntries={['/clients/client-a/nutrition']}>
      <CoachSidebar
        collapsed={collapsed}
        activeClientId={client.id}
        clients={[client]}
        attentionCount={2}
        onToggleCollapsed={vi.fn()}
        onClientChange={vi.fn()}
        onOpenAttention={vi.fn()}
      />
    </MemoryRouter>,
  );
}

describe('CoachSidebar navigation', () => {
  it('exposes all destinations in the desktop primary navigation with an accessible active state', () => {
    renderSidebar();
    const navigation = screen.getByRole('navigation', { name: 'Coach workspace navigation' });

    for (const destination of [
      'Overview',
      'Athletes',
      'Check-ins',
      'Nutrition',
      'Training',
      'Progress',
      'Review',
      'Ingredients',
    ]) {
      expect(within(navigation).getByRole('link', { name: destination })).toBeInTheDocument();
    }

    expect(within(navigation).getByRole('link', { name: 'Nutrition' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button', { name: 'Account' })).not.toBeInTheDocument();
  });

  it('keeps collapsed navigation and attention controls named', () => {
    renderSidebar(true);
    const navigation = screen.getByRole('navigation', { name: 'Coach workspace navigation' });

    expect(within(navigation).getByRole('link', { name: 'Progress' })).toHaveAttribute('aria-label', 'Progress');
    expect(screen.getByRole('button', { name: 'Open attention, 2 review actions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand navigation' })).toBeInTheDocument();
  });

  it('keeps secondary mobile work areas available from one navigation menu', () => {
    renderSidebar();
    fireEvent.click(screen.getByRole('button', { name: 'Open work areas' }));

    const workAreas = screen.getByRole('navigation', { name: 'Coach work areas' });
    for (const destination of ['Check-ins', 'Nutrition', 'Training', 'Progress', 'Ingredients']) {
      expect(within(workAreas).getByRole('link', { name: destination })).toHaveAttribute(
        'href',
        `/clients/${client.id}/${destination === 'Check-ins' ? 'checkin' : destination.toLowerCase()}`,
      );
    }
  });
});
