import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ClientLayout from './ClientLayout';

const mocks = vi.hoisted(() => ({
  useAuth: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: mocks.useAuth }));

function CurrentPath() {
  const { pathname } = useLocation();
  return <output data-testid="current-path">{pathname}</output>;
}

describe('ClientLayout persistent navigation', () => {
  beforeEach(() => {
    mocks.useAuth.mockReturnValue({
      user: { email: 'athlete@example.com', user_metadata: { full_name: 'Alex Morgan' } },
      signOut: vi.fn(),
      clientId: null,
    });
  });

  it('keeps all six destinations available in desktop and mobile navigation', () => {
    render(
      <MemoryRouter initialEntries={['/my-plan']}>
        <Routes>
          <Route path="/" element={<ClientLayout />}>
            <Route path="my-plan" element={<p>Today route</p>} />
            <Route path="train" element={<p>Training route</p>} />
            <Route path="checkin" element={<p>Check-in route</p>} />
            <Route path="progress" element={<p>Progress route</p>} />
            <Route path="alerts" element={<p>Alerts route</p>} />
            <Route path="messages" element={<p>Messages route</p>} />
          </Route>
        </Routes>
        <CurrentPath />
      </MemoryRouter>,
    );

    const navigationRegions = screen.getAllByRole('navigation', { name: 'Athlete navigation' });
    expect(navigationRegions).toHaveLength(2);
    for (const navigation of navigationRegions) {
      for (const destination of ['Today', 'Training', 'Check-in', 'Progress', 'Alerts', 'Messages']) {
        expect(within(navigation).getByRole('link', { name: destination })).toBeInTheDocument();
      }
      expect(within(navigation).getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
    }

    fireEvent.click(within(navigationRegions[0]).getByRole('link', { name: 'Training' }));

    expect(screen.getByTestId('current-path')).toHaveTextContent('/train');
    expect(screen.getByText('Training route')).toBeInTheDocument();
  });
});
