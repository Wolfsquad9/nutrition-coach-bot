/**
 * AppLayout — shared shell with header, client selector, and navigation.
 * Renders children via React Router <Outlet />.
 */

import { Outlet, useNavigate, useLocation, useParams } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { useSupabaseClients } from '@/hooks/useSupabaseClients';
import type { Client, CompletePlan } from '@/types';
import type { ClientIngredientRestrictions } from '@/utils/ingredientSubstitution';
import { useReviewQueue } from '@/hooks/useReviewQueue';
import type { ReviewQueueState } from '@/hooks/useReviewQueue';
import { CoachWorkspaceHeader } from '@/components/coach/CoachWorkspaceHeader';
import { CoachWorkspacePanels } from '@/components/coach/CoachWorkspacePanels';
import { CoachSidebar } from '@/components/coach/CoachSidebar';

/**
 * Shared state exposed to child routes via AppLayout context.
 * Child routes access this via the useAppLayout() hook (defined below).
 */
export interface AppLayoutContext {
  clients: Client[];
  activeClientId: string | null;
  activeClient: Client | null;
  isLoadingClients: boolean;
  clientError: string | null;
  reviewQueue: ReviewQueueState;
  setActiveClientId: (id: string) => void;
  handleCreateClient: (client: Client) => Promise<{ success: boolean; client: Client | null; error: string | null }>;
  handleDeleteClient: (clientId: string) => Promise<{ success: boolean; error: string | null }>;
  refreshClients: () => void;
  createNewClientDraft: () => Client;
  clientRestrictions: ClientIngredientRestrictions[];
  setClientRestrictions: React.Dispatch<React.SetStateAction<ClientIngredientRestrictions[]>>;
  generatedPlan: CompletePlan | null;
  setGeneratedPlan: React.Dispatch<React.SetStateAction<CompletePlan | null>>;
}

const CLIENT_AREAS = [
  { label: 'Athletes', path: '' },
  { label: 'Profile', path: 'profile' },
  { label: 'Ingredients', path: 'ingredients' },
  { label: 'Check-ins', path: 'checkin' },
  { label: 'Nutrition', path: 'nutrition' },
  { label: 'Review', path: 'review' },
  { label: 'Training', path: 'training' },
  { label: 'Progress', path: 'progress' },
] as const;

export default function AppLayout() {
  const { isLoading: isAuthLoading, user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { clientId: routeClientId } = useParams<{ clientId: string }>();

  const {
    clients,
    activeClientId,
    activeClient,
    isLoading: isLoadingClients,
    error: clientError,
    setActiveClientId,
    handleCreateClient,
    handleDeleteClient,
    refreshClients,
    createNewClientDraft,
  } = useSupabaseClients();
  
  const [clientRestrictions, setClientRestrictions] = useState<ClientIngredientRestrictions[]>([]);
  const [generatedPlan, setGeneratedPlan] = useState<CompletePlan | null>(null);
  const [clientContextOpen, setClientContextOpen] = useState(false);
  const [attentionOpen, setAttentionOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const attention = useReviewQueue(clients);
  const routeClient = routeClientId
    ? clients.find(client => client.id === routeClientId) ?? null
    : null;
  const workspaceClientId = routeClientId ? routeClient?.id ?? null : activeClientId;
  const workspaceClient = routeClientId ? routeClient : activeClient;

  // The route is the source of truth for both the selected athlete and area.
  const pathSegments = location.pathname.split('/').filter(Boolean);
  const clientAreaPath = routeClientId ? pathSegments[2] ?? '' : '';
  const activeAreaLabel = (() => {
    if (location.pathname === '/' || location.pathname === '/overview') return 'Overview';
    if (location.pathname === '/athletes') return 'Athletes';
    if (location.pathname === '/review' || clientAreaPath === 'review') return 'Review';
    if (routeClientId) {
      return CLIENT_AREAS.find((area) => area.path === clientAreaPath)?.label ?? 'Athletes';
    }
    return 'Overview';
  })();
  const attentionCount = attention.queue?.needsDecision.length ?? 0;

  const handleClientChange = (clientId: string) => {
    setActiveClientId(clientId);
    setGeneratedPlan(null);
    if (location.pathname === '/' || location.pathname === '/overview' || location.pathname === '/review') {
      return;
    }
    const areaPath = routeClientId ? pathSegments[2] ?? '' : '';
    const route = CLIENT_AREAS.find((area) => area.path === areaPath);
    navigate(`/clients/${clientId}${route?.path ? `/${route.path}` : ''}`);
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  useEffect(() => {
    if (!routeClientId || isLoadingClients || clientError) return;

    if (!routeClient) {
      navigate('/overview', { replace: true });
      return;
    }

    if (activeClientId !== routeClient.id) {
      setActiveClientId(routeClient.id);
    }
  }, [
    activeClientId,
    clientError,
    isLoadingClients,
    navigate,
    routeClient,
    routeClientId,
    setActiveClientId,
  ]);

  // Isolate generated plan to the active client. The active client can change
  // via routing (deep link, browser back/forward) as well as via the selector,
  // so reset in both paths. Resetting in handleClientChange covers the
  // selector path; this effect covers the routing path.
  useEffect(() => {
    setGeneratedPlan(null);
  }, [workspaceClientId, setGeneratedPlan]);

  // Create context object. Must be called unconditionally before any early return
  // to satisfy React Hook rules (hooks must execute in the same order every render).
  const context: AppLayoutContext = useMemo(
    () => ({
      clients,
      activeClientId: workspaceClientId,
      activeClient: workspaceClient,
      isLoadingClients,
      clientError,
      reviewQueue: attention,
      setActiveClientId,
      handleCreateClient,
      handleDeleteClient,
      refreshClients,
      createNewClientDraft,
      clientRestrictions,
      setClientRestrictions,
      generatedPlan,
      setGeneratedPlan,
    }),
    [
      clients,
      workspaceClientId,
      workspaceClient,
      isLoadingClients,
      clientError,
      attention,
      setActiveClientId,
      handleCreateClient,
      handleDeleteClient,
      refreshClients,
      createNewClientDraft,
      clientRestrictions,
      setClientRestrictions,
      generatedPlan,
      setGeneratedPlan,
    ]
  );

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="p-8">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="tactical-label">Initializing authentication</p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <CoachSidebar
        collapsed={sidebarCollapsed}
        activeClientId={workspaceClientId}
        clients={clients}
        attentionCount={attentionCount}
        onToggleCollapsed={() => setSidebarCollapsed((value) => !value)}
        onClientChange={handleClientChange}
        onOpenAttention={() => setAttentionOpen(true)}
      />

      <div className={sidebarCollapsed ? 'md:pl-[72px]' : 'md:pl-[224px]'}>
        <CoachWorkspaceHeader
          clients={clients}
          activeClient={workspaceClient}
          activeClientId={workspaceClientId}
          activeAreaLabel={activeAreaLabel}
          attentionCount={attentionCount}
          isLoadingAttention={attention.status === 'loading'}
          onClientChange={handleClientChange}
          onOpenClientContext={() => setClientContextOpen(true)}
          onOpenAttention={() => setAttentionOpen(true)}
          onLogout={handleLogout}
          signedInAs={user?.email ? `Signed in as ${user.email}` : undefined}
        />

        <CoachWorkspacePanels
          clientContextOpen={clientContextOpen}
          attentionOpen={attentionOpen}
          activeClient={workspaceClient}
          attention={attention}
          onClientContextOpenChange={setClientContextOpen}
          onAttentionOpenChange={setAttentionOpen}
        />

        <main className="mx-auto max-w-[1440px] px-4 py-5 lg:px-6 lg:py-6">
          {routeClientId && !routeClient ? (
            <p role={clientError ? 'alert' : 'status'} className="py-8 text-center text-sm text-muted-foreground">
              {isLoadingClients
                ? 'Loading athlete workspace…'
                : clientError
                  ? `Unable to verify athlete access: ${clientError}`
                  : 'Athlete is not available.'}
            </p>
          ) : (
            <Outlet context={context} />
          )}
        </main>
      </div>
    </div>
  );
}
