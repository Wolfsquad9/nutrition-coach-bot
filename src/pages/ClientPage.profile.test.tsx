import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { Client } from '@/types';
import ClientPage from './ClientPage';

const mocks = vi.hoisted(() => ({
  useAppLayout: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/hooks/useAppLayout', () => ({ useAppLayout: mocks.useAppLayout }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));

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

describe('ClientPage profile management', () => {
  beforeEach(() => {
    mocks.useAppLayout.mockReturnValue({
      clients: [client],
      activeClientId: client.id,
      activeClient: client,
      isLoadingClients: false,
      clientError: null,
      handleCreateClient: vi.fn(),
      handleDeleteClient: vi.fn(),
      createNewClientDraft: vi.fn(),
      clientRestrictions: [],
    });
  });

  it('keeps invitation and deletion actions on the focused profile page', () => {
    render(
      <MemoryRouter initialEntries={[`/clients/${client.id}/profile`]}>
        <ClientPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Athlete profile: Alex Morgan/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to athlete workspace/i })).toHaveAttribute(
      'href',
      `/clients/${client.id}`,
    );
    expect(screen.getByRole('button', { name: 'New' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Invite Client' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });
});
