import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import CommandCenterPage from './CommandCenterPage';

const mocks = vi.hoisted(() => ({
  client: { id: 'client-a', firstName: 'Alex', lastName: 'Morgan', targetWeight: null },
  useAppLayout: vi.fn(),
}));

vi.mock('@/hooks/useAppLayout', () => ({ useAppLayout: mocks.useAppLayout }));
vi.mock('@/components/ProgressTracker', () => ({ ProgressTracker: () => null }));

function CurrentPath() {
  const location = useLocation();
  return <output data-testid="current-path">{location.pathname}</output>;
}

describe('CommandCenterPage workflow navigation', () => {
  beforeEach(() => {
    mocks.useAppLayout.mockReturnValue({
      clients: [mocks.client],
      activeClient: mocks.client,
      isLoadingClients: false,
      clientError: null,
      reviewQueue: {
        queue: { needsDecision: [], resolved: [] },
        status: 'ready',
        error: null,
      },
    });
  });

  it('opens the selected athlete workspace from the Command Center', () => {
    render(
      <MemoryRouter initialEntries={['/overview']}>
        <CommandCenterPage />
        <CurrentPath />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /open athlete workspace/i }));

    expect(screen.getByTestId('current-path')).toHaveTextContent('/clients/client-a');
  });

  it('keeps athlete profile management available from the Command Center', () => {
    render(
      <MemoryRouter initialEntries={['/overview']}>
        <CommandCenterPage />
        <CurrentPath />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('link', { name: /manage athletes/i }));

    expect(screen.getByTestId('current-path')).toHaveTextContent('/athletes');
  });
});
