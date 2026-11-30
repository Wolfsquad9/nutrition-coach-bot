import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock3, Dumbbell, Target, Utensils, Users } from 'lucide-react';
import { useAppLayout } from '@/hooks/useAppLayout';
import { getClientShortName } from '@/utils/clientHelpers';
import { ProgressTracker } from '@/components/ProgressTracker';

function formatToday() {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(new Date());
}

export default function CommandCenterPage() {
  const navigate = useNavigate();
  const { clients, activeClient, isLoadingClients, clientError, reviewQueue: attention } = useAppLayout();
  const needsDecision = attention.queue?.needsDecision ?? [];
  const firstPriority = needsDecision[0] ?? null;

  return (
    <div className="space-y-5">
      <section className="border-b border-border pb-5">
        <p className="tactical-label">{formatToday()}</p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">Command Center</h2>
            <p className="mt-1 text-sm text-muted-foreground">Your current coaching workspace.</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {activeClient && (
              <button
                type="button"
                onClick={() => navigate(`/clients/${activeClient.id}`)}
                className="flex items-center gap-2 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Open athlete workspace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <Link
              to="/athletes"
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Manage athletes
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {clientError && (
        <div className="border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Unable to load athlete context: {clientError}
        </div>
      )}

      <section className="grid grid-cols-2 gap-px border border-border bg-border lg:grid-cols-4">
        <div className="bg-card p-4">
          <Users className="h-4 w-4 text-primary" />
          <p className="mt-4 tactical-label">Athletes</p>
          <p className="mt-1 font-display text-2xl font-semibold">{isLoadingClients ? '—' : clients.length}</p>
        </div>
        <div className="bg-card p-4">
          <Target className="h-4 w-4 text-primary" />
          <p className="mt-4 tactical-label">Review actions</p>
          <p className="mt-1 font-display text-2xl font-semibold">{attention.status === 'ready' ? needsDecision.length : '—'}</p>
        </div>
        <div className="bg-card p-4">
          <CheckCircle2 className="h-4 w-4 text-success" />
          <p className="mt-4 tactical-label">Reviewed today</p>
          <p className="mt-1 font-display text-2xl font-semibold">
            {attention.status === 'ready' ? attention.queue?.resolved.length ?? 0 : '—'}
          </p>
        </div>
        <div className="bg-card p-4">
          <Clock3 className="h-4 w-4 text-info" />
          <p className="mt-4 tactical-label">Review queue</p>
          <p className="mt-1 font-display text-base font-semibold">
            {attention.status === 'loading' ? 'Loading' : attention.status === 'error' ? 'Unavailable' : 'Current'}
          </p>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
        <div className="border-y border-border py-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="tactical-label">Priority</p>
              <h3 className="mt-1 font-display text-lg font-semibold">Current coaching action</h3>
            </div>
            {needsDecision.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/review')}
                className="text-xs text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                View all
              </button>
            )}
          </div>

          {attention.status === 'loading' && (
            <div className="mt-5 h-20 animate-pulse bg-muted/40" />
          )}
          {attention.status === 'error' && (
            <p className="mt-5 text-sm text-destructive">{attention.error ?? 'Unable to load review actions.'}</p>
          )}
          {attention.status === 'ready' && !firstPriority && (
            <div className="mt-5 flex items-center gap-3 text-sm text-muted-foreground">
              <CheckCircle2 className="h-5 w-5 text-success" />
              No outstanding review actions.
            </div>
          )}
          {firstPriority && (
            <button
              type="button"
              onClick={() => navigate(`/clients/${firstPriority.clientId}/review`)}
              className="mt-5 flex w-full items-center justify-between border-l-2 border-primary bg-primary/5 px-4 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div>
                <p className="font-semibold text-foreground">{firstPriority.clientName}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {firstPriority.decisionAction ? 'Recorded action:' : 'Review action required'}
                  {firstPriority.decisionAction ? ` ${firstPriority.decisionAction}` : ''}
                </p>
              </div>
              <ArrowRight className="h-5 w-5 text-primary" />
            </button>
          )}
        </div>

        <div className="border-y border-border py-5">
          {activeClient ? (
            <ProgressTracker
              compact
              clientId={activeClient.id}
              clientName={getClientShortName(activeClient)}
              targetWeight={activeClient.targetWeight ?? null}
            />
          ) : (
            <>
              <p className="tactical-label">Athletes</p>
              <p className="mt-3 text-sm text-muted-foreground">
                {isLoadingClients ? 'Loading athlete context…' : 'Select an athlete to see recorded progress.'}
              </p>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Nutrition', icon: Utensils, path: 'nutrition' },
          { label: 'Training', icon: Dumbbell, path: 'training' },
          { label: 'Check-ins', icon: Clock3, path: 'checkin' },
          { label: 'Review', icon: Target, path: 'review' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => activeClient
                ? navigate(`/clients/${activeClient.id}/${item.path}`)
                : navigate(item.path === 'review' ? '/review' : '/')}
              className="flex items-center justify-between bg-card px-4 py-4 text-left hover:bg-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-3 text-sm font-medium">
                <Icon className="h-4 w-4 text-primary" />
                {item.label}
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </button>
          );
        })}
      </section>
    </div>
  );
}
