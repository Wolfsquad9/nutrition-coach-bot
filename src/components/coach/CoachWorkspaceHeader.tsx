import { Bell, ChevronRight, LogOut, PanelRightOpen, UserRound } from 'lucide-react';
import type { Client } from '@/types';
import { getClientShortName } from '@/utils/clientHelpers';
import { ClientSelector } from '@/components/ClientSelector';
import { Button } from '@/components/ui/button';

interface CoachWorkspaceHeaderProps {
  readonly clients: Client[];
  readonly activeClient: Client | null;
  readonly activeClientId: string | null;
  readonly activeAreaLabel: string;
  readonly attentionCount: number;
  readonly isLoadingAttention: boolean;
  readonly onClientChange: (clientId: string) => void;
  readonly onOpenClientContext: () => void;
  readonly onOpenAttention: () => void;
  readonly onLogout: () => void;
  readonly signedInAs?: string;
}

export function CoachWorkspaceHeader({
  clients,
  activeClient,
  activeClientId,
  activeAreaLabel,
  attentionCount,
  isLoadingAttention,
  onClientChange,
  onOpenClientContext,
  onOpenAttention,
  onLogout,
  signedInAs,
}: CoachWorkspaceHeaderProps) {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto max-w-[1440px] px-4 py-3 lg:px-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="h-8 w-1 shrink-0 bg-primary" aria-hidden="true" />
            <div className="min-w-0">
              <p className="tactical-label">FitPlan Command</p>
              <h1 className="truncate font-display text-lg font-semibold text-foreground sm:text-xl">
                {activeClient ? getClientShortName(activeClient) : 'Athlete workspace'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="relative h-9"
              onClick={onOpenAttention}
              aria-label={isLoadingAttention ? 'Loading attention' : `${attentionCount} review actions`}
            >
              <Bell className="h-4 w-4" />
              <span className="hidden lg:inline">Attention</span>
              {attentionCount > 0 && (
                <span className="ml-1 min-w-5 rounded-sm bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {attentionCount}
                </span>
              )}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onLogout}
              className="shrink-0"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Log out</span>
            </Button>
          </div>
        </div>

        <div className="mt-3 grid gap-3 border-t border-border/70 pt-3 lg:grid-cols-[minmax(220px,280px)_1fr_auto] lg:items-center">
          <div className="min-w-0">
            {clients.length > 0 ? (
              <ClientSelector
                clients={clients}
                activeClientId={activeClientId}
                onClientChange={onClientChange}
                label=""
                placeholder="Select athlete"
                className="min-w-0"
              />
            ) : (
              <div className="flex h-9 items-center gap-2 text-sm text-muted-foreground">
                <UserRound className="h-4 w-4" />
                No athletes
              </div>
            )}
          </div>

          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="text-muted-foreground">Workspace</span>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="truncate font-medium text-foreground">{activeAreaLabel}</span>
          </div>

          <div className="flex items-center justify-between gap-2 lg:justify-end">
            {activeClient && (
              <Button type="button" variant="outline" size="sm" onClick={onOpenClientContext}>
                <PanelRightOpen className="mr-2 h-4 w-4" />
                Athlete context
              </Button>
            )}
            {signedInAs && (
              <span className="hidden truncate text-xs text-muted-foreground xl:inline">{signedInAs}</span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
