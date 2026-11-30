import { Link } from 'react-router-dom';
import { Activity, ArrowRight, CheckSquare, Dumbbell, Target, Utensils } from 'lucide-react';
import { useAppLayout } from '@/hooks/useAppLayout';
import { ProgressTracker } from '@/components/ProgressTracker';
import { presentClientReviewStatus } from '@/components/review/reviewPresentation';

const WORK_AREAS = [
  { label: 'Nutrition', path: 'nutrition', icon: Utensils },
  { label: 'Training', path: 'training', icon: Dumbbell },
  { label: 'Check-ins', path: 'checkin', icon: CheckSquare },
  { label: 'Progress', path: 'progress', icon: Activity },
  { label: 'Review', path: 'review', icon: Target },
] as const;

export default function AthleteWorkspacePage() {
  const { activeClient, activeClientId, reviewQueue } = useAppLayout();

  if (!activeClient || !activeClientId) {
    return (
      <p role="status" className="py-8 text-center text-sm text-muted-foreground">
        Loading athlete workspace…
      </p>
    );
  }

  const clientReview = reviewQueue.queue?.needsDecision.find((item) => item.clientId === activeClientId)
    ?? reviewQueue.queue?.resolved.find((item) => item.clientId === activeClientId)
    ?? null;
  const athleteName = `${activeClient.firstName} ${activeClient.lastName}`.trim();

  return (
    <div className="space-y-6">
      <section className="border-b border-border pb-5">
        <p className="tactical-label">Athlete workspace</p>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
              {athleteName}
            </h2>
            {activeClient.email && (
              <p className="mt-1 text-sm text-muted-foreground">{activeClient.email}</p>
            )}
          </div>
          <Link
            to={`/clients/${activeClientId}/profile`}
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Manage athlete profile
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section aria-labelledby="athlete-context-heading" className="border-b border-border pb-5">
        <h3 id="athlete-context-heading" className="tactical-section-header">Coaching context</h3>
        <dl className="mt-3 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="tactical-label">Goal</dt>
            <dd className="mt-1 text-sm font-medium capitalize text-foreground">
              {activeClient.primaryGoal.replace(/_/g, ' ')}
            </dd>
          </div>
          <div>
            <dt className="tactical-label">Nutrition preference</dt>
            <dd className="mt-1 text-sm font-medium capitalize text-foreground">{activeClient.dietType}</dd>
          </div>
          <div>
            <dt className="tactical-label">Planned training days</dt>
            <dd className="mt-1 text-sm font-medium text-foreground">
              {activeClient.trainingDaysPerWeek
                ? `${activeClient.trainingDaysPerWeek} per week`
                : 'Not set'}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="review-status-heading" className="border-b border-border pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="tactical-label">Persisted review status</p>
            <h3 id="review-status-heading" className="mt-1 font-display text-lg font-semibold text-foreground">
              Coaching attention
            </h3>
          </div>
        </div>

        {(reviewQueue.status === 'loading' || reviewQueue.status === 'idle') && (
          <p role="status" className="mt-3 text-sm text-muted-foreground">Loading persisted review status…</p>
        )}
        {reviewQueue.status === 'error' && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            Review status unavailable: {reviewQueue.error ?? 'Unable to load review data.'}
          </p>
        )}
        {reviewQueue.status === 'ready' && clientReview && (
          <div className="mt-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
            <p className="text-sm font-medium text-foreground">
              {clientReview.decisionStatus === 'needed' ? 'Decision needed' : 'Decision recorded'}
            </p>
            <p className="text-sm text-muted-foreground">
              {presentClientReviewStatus(clientReview.reviewStatus).label}
              {clientReview.reviewDate ? ` · Review date ${clientReview.reviewDate}` : ''}
            </p>
          </div>
        )}
        {reviewQueue.status === 'ready' && !clientReview && (
          <p className="mt-3 text-sm text-muted-foreground">
            No persisted review status is available for this athlete.
          </p>
        )}
        {clientReview?.decisionStatus === 'needed' && (
          <Link
            to={`/clients/${activeClientId}/review`}
            className="mt-3 inline-flex items-center gap-2 text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Review outstanding decision
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </section>

      <section aria-labelledby="athlete-work-areas-heading">
        <h3 id="athlete-work-areas-heading" className="tactical-section-header">Work areas</h3>
        <nav className="mt-3 grid gap-x-6 sm:grid-cols-2" aria-label="Athlete work areas">
          {WORK_AREAS.map(({ label, path, icon: Icon }) => (
            <Link
              key={path}
              to={`/clients/${activeClientId}/${path}`}
              className="flex min-h-12 items-center justify-between border-b border-border py-3 text-sm font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                {label}
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </section>

      <section aria-label="Recent recorded progress" className="border-t border-border pt-5">
        <ProgressTracker
          compact
          clientId={activeClientId}
          clientName={athleteName}
          targetWeight={activeClient.targetWeight ?? null}
        />
      </section>
    </div>
  );
}
