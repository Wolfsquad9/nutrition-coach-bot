import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import type { AppLayoutContext } from '@/components/AppLayout';
import AppLayout from '@/components/AppLayout';

const mocks = vi.hoisted(() => ({
  clientA: { id: 'client-a', firstName: 'Alex' },
  clientB: { id: 'client-b', firstName: 'Jordan' },
  setActiveClientId: vi.fn(),
  useAuth: vi.fn(),
  useReviewQueue: vi.fn(),
  useSupabaseClients: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: mocks.useAuth }));
vi.mock('@/hooks/useReviewQueue', () => ({ useReviewQueue: mocks.useReviewQueue }));
vi.mock('@/hooks/useSupabaseClients', () => ({ useSupabaseClients: mocks.useSupabaseClients }));
vi.mock('@/components/coach/CoachSidebar', () => ({ CoachSidebar: () => null }));
vi.mock('@/components/coach/CoachWorkspaceHeader', () => ({ CoachWorkspaceHeader: () => null }));
vi.mock('@/components/coach/CoachWorkspacePanels', () => ({ CoachWorkspacePanels: () => null }));

function WorkspaceProbe() {
  const { activeClientId, activeClient } = useOutletContext<AppLayoutContext>();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div>
      <output data-testid="workspace-context">
        {activeClientId}:{activeClient?.firstName ?? 'none'}:{location.pathname}
      </output>
      <button type="button" onClick={() => navigate('/clients/client-b/nutrition')}>
        Open client B
      </button>
      <button type="button" onClick={() => navigate(`/clients/${activeClientId}/training`)}>
        Open training for selected athlete
      </button>
      <button type="button" onClick={() => navigate(-1)}>Back</button>
      <button type="button" onClick={() => navigate(1)}>Forward</button>
    </div>
  );
}

describe('AppLayout route context', () => {
  beforeEach(() => {
    mocks.setActiveClientId.mockClear();
    mocks.useAuth.mockReturnValue({
      isLoading: false,
      user: null,
      signOut: vi.fn(),
    });
    mocks.useReviewQueue.mockReturnValue({
      queue: { needsDecision: [], resolved: [] },
      status: 'ready',
      error: null,
    });
    mocks.useSupabaseClients.mockReturnValue({
      clients: [mocks.clientA, mocks.clientB],
      activeClientId: mocks.clientA.id,
      activeClient: mocks.clientA,
      isLoading: false,
      error: null,
      setActiveClientId: mocks.setActiveClientId,
      handleCreateClient: vi.fn(),
      handleDeleteClient: vi.fn(),
      refreshClients: vi.fn(),
      createNewClientDraft: vi.fn(),
    });
  });

  it('uses the routed athlete for navigation and updates selection on route changes', async () => {
    render(
      <MemoryRouter initialEntries={['/clients/client-a/nutrition']}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="clients/:clientId/:area" element={<WorkspaceProbe />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open client B' }));

    expect(await screen.findByTestId('workspace-context')).toHaveTextContent(
      'client-b:Jordan:/clients/client-b/nutrition',
    );
    await waitFor(() => expect(mocks.setActiveClientId).toHaveBeenCalledWith('client-b'));

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open training for selected athlete' }));

    await waitFor(() => {
      expect(screen.getByTestId('workspace-context')).toHaveTextContent(
        'client-b:Jordan:/clients/client-b/training',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => {
      expect(screen.getByTestId('workspace-context')).toHaveTextContent(
        'client-b:Jordan:/clients/client-b/nutrition',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
    await waitFor(() => {
      expect(screen.getByTestId('workspace-context')).toHaveTextContent(
        'client-b:Jordan:/clients/client-b/training',
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await waitFor(() => {
      expect(screen.getByTestId('workspace-context')).toHaveTextContent(
        'client-a:Alex:/clients/client-a/nutrition',
      );
    });
  });
});
