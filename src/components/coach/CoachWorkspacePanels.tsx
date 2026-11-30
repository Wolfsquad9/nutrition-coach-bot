import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Loader2, UserRound } from 'lucide-react';
import type { Client } from '@/types';
import type { ReviewQueueItem } from '@/services/review/reviewQueueService';
import type { ReviewQueueState } from '@/hooks/useReviewQueue';
import { getClientShortName } from '@/utils/clientHelpers';
import { presentClientReviewStatus } from '@/components/review/reviewPresentation';
import { presentCoachAction } from '@/components/review/coachDecisionPresentation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ProgressTracker } from '@/components/ProgressTracker';

interface CoachWorkspacePanelsProps {
  readonly clientContextOpen: boolean;
  readonly attentionOpen: boolean;
  readonly activeClient: Client | null;
  readonly attention: ReviewQueueState;
  readonly onClientContextOpenChange: (open: boolean) => void;
  readonly onAttentionOpenChange: (open: boolean) => void;
}

function AttentionRow({ item }: { item: ReviewQueueItem }) {
  const navigate = useNavigate();
  const status = presentClientReviewStatus(item.reviewStatus);
  const action = item.decisionAction ? presentCoachAction(item.decisionAction).label : 'Decision needed';

  return (
    <button
      type="button"
      onClick={() => navigate(`/clients/${item.clientId}/review`)}
      className="flex w-full items-center justify-between gap-3 border-b border-border px-1 py-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-foreground">{item.clientName}</p>
        <p className="mt-1 text-xs text-muted-foreground">{status.label} · {action}</p>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
    </button>
  );
}

export function CoachWorkspacePanels({
  clientContextOpen,
  attentionOpen,
  activeClient,
  attention,
  onClientContextOpenChange,
  onAttentionOpenChange,
}: CoachWorkspacePanelsProps) {
  const navigate = useNavigate();
  const needsDecision = attention.queue?.needsDecision ?? [];

  return (
    <>
      <Sheet open={clientContextOpen} onOpenChange={onClientContextOpenChange}>
        <SheetContent side="right" className="w-[92vw] overflow-y-auto border-l border-border sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="pr-8">Athlete context</SheetTitle>
            <SheetDescription>Secondary information for the active athlete.</SheetDescription>
          </SheetHeader>

          {activeClient ? (
            <div className="mt-6 space-y-5">
              <div className="border-l-2 border-primary pl-4">
                <p className="text-lg font-semibold text-foreground">{getClientShortName(activeClient)}</p>
                {activeClient.email && <p className="mt-1 text-sm text-muted-foreground">{activeClient.email}</p>}
              </div>

              <dl className="grid grid-cols-2 gap-px overflow-hidden border border-border bg-border">
                {[
                  ['Goal', activeClient.primaryGoal.replace('_', ' ')],
                  ['Activity', activeClient.activityLevel.replace('_', ' ')],
                  ['Profile weight', activeClient.weight > 0 ? `${activeClient.weight} kg` : 'Not set'],
                  ['Diet', activeClient.dietType],
                  ['Meals/day', String(activeClient.mealsPerDay)],
                  ['Training days', activeClient.trainingDaysPerWeek ? String(activeClient.trainingDaysPerWeek) : 'Not set'],
                ].map(([label, value]) => (
                  <div key={label} className="bg-card p-3">
                    <dt className="tactical-label">{label}</dt>
                    <dd className="mt-1 text-sm font-medium capitalize text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>

              <ProgressTracker
                compact
                clientId={activeClient.id}
                clientName={getClientShortName(activeClient)}
                targetWeight={activeClient.targetWeight ?? null}
              />

              <div className="space-y-2">
                <Link
                  to={`/clients/${activeClient.id}/progress`}
                  className="flex items-center justify-between border-b border-border py-2 text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  View progress history
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Button asChild type="button" variant="outline" className="w-full">
                  <Link to={`/clients/${activeClient.id}/profile`}>
                    <UserRound className="h-4 w-4" aria-hidden="true" />
                    Manage athlete profile
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-8 flex flex-col items-center gap-3 text-center text-muted-foreground">
              <UserRound className="h-8 w-8" />
              <p>Select an athlete to inspect context.</p>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={attentionOpen} onOpenChange={onAttentionOpenChange}>
        <SheetContent side="right" className="w-[92vw] overflow-y-auto border-l border-border sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="pr-8">Attention</SheetTitle>
            <SheetDescription>Current cross-client review actions.</SheetDescription>
          </SheetHeader>

          <div className="mt-6">
            {attention.status === 'loading' && (
              <div className="flex items-center gap-3 border-y border-border py-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading review actions
              </div>
            )}
            {attention.status === 'error' && (
              <div className="flex items-start gap-3 border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {attention.error ?? 'Unable to load review actions.'}
              </div>
            )}
            {attention.status === 'ready' && needsDecision.length === 0 && (
              <div className="flex items-start gap-3 border-y border-border py-4">
                <CheckCircle2 className="mt-0.5 h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground">No review actions remain</p>
                  <p className="mt-1 text-xs text-muted-foreground">The current review queue is clear.</p>
                </div>
              </div>
            )}
            {needsDecision.map((item) => <AttentionRow key={item.clientId} item={item} />)}

            <Button
              type="button"
              variant="outline"
              className="mt-5 w-full"
              onClick={() => navigate('/review')}
            >
              Open review queue
              <Badge variant="outline" className="ml-2 border-primary/40 text-primary">
                {needsDecision.length}
              </Badge>
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
