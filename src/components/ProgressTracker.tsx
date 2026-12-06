import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Camera } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import {
  fetchProgressEntries,
  upsertProgressEntry,
  todayIso,
  latestWeightDelta,
  type ProgressEntryView,
} from '@/services/progress';
import { HistoricalTrendChart } from '@/components/visualisation/HistoricalTrendChart';
import { TargetIndicator } from '@/components/visualisation/TargetIndicator';
import {
  filterProgressEntriesByRange,
  buildHistoricalTrendPoints,
  type ProgressRangeKey,
} from '@/components/visualisation/progressRanges';

interface ProgressTrackerProps {
  readonly clientId: string;
  readonly clientName: string;
  readonly targetWeight?: number | null;
  readonly compact?: boolean;
}

export const ProgressTracker = ({
  clientId,
  clientName,
  targetWeight = null,
  compact = false,
}: ProgressTrackerProps) => {
  const [progressData, setProgressData] = useState<ProgressEntryView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddEntry, setShowAddEntry] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [range, setRange] = useState<ProgressRangeKey>('90');
  const [newEntry, setNewEntry] = useState<{
    weight?: number;
    bodyFat?: number;
    nutritionAdherence?: number;
  }>({});
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();
  const activeClientIdRef = useRef(clientId);

  useEffect(() => {
    activeClientIdRef.current = clientId;
  }, [clientId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!isAuthenticated || !clientId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      setShowAddEntry(false);
      setNewEntry({});
      const { data, error: loadError } = await fetchProgressEntries(clientId);
      if (cancelled) return;
      if (loadError) {
        setProgressData([]);
        setError(loadError);
      } else {
        setProgressData(data ?? []);
      }
      setIsLoading(false);
    }
    void load();
    return () => { cancelled = true; };
  }, [clientId, isAuthenticated]);

  const handleAddEntry = async () => {
    if (!isAuthenticated) {
      toast({ title: 'Not signed in', description: 'Please sign in to save progress entries.', variant: 'destructive' });
      return;
    }
    if (!newEntry.weight && !newEntry.bodyFat && newEntry.nutritionAdherence === undefined) {
      toast({ title: 'No measurement', description: 'Enter at least one recorded value.', variant: 'destructive' });
      return;
    }

    const saveClientId = clientId;
    const savedDate = todayIso();
    setIsSaving(true);

    const { data, error: saveError } = await upsertProgressEntry({
      clientId: saveClientId,
      date: savedDate,
      weight: newEntry.weight,
      bodyFat: newEntry.bodyFat,
      nutritionAdherence: newEntry.nutritionAdherence,
    });

    setIsSaving(false);
    if (activeClientIdRef.current !== saveClientId) {
      return;
    }

    if (saveError) {
      toast({ title: 'Could not save progress', description: saveError, variant: 'destructive' });
      return;
    }
    if (data) {
      setProgressData((entries) => [
        ...entries.filter((entry) => entry.date !== data.date),
        data,
      ].sort((a, b) => a.date.localeCompare(b.date)));
    }
    toast({ title: 'Progress recorded', description: 'The measurement was saved.' });
    setShowAddEntry(false);
    setNewEntry({});
  };

  const rangedData = useMemo(() => {
    return filterProgressEntriesByRange(progressData, range);
  }, [progressData, range]);

  const weightPoints = buildHistoricalTrendPoints(rangedData, 'weight');
  const bodyFatPoints = buildHistoricalTrendPoints(rangedData, 'bodyFat');
  const sortedProgress = [...progressData].sort((a, b) => a.date.localeCompare(b.date));
  const latestWeightEntry = [...sortedProgress].reverse().find((entry) => typeof entry.weight === 'number');
  const latestWeight = latestWeightEntry?.weight ?? null;
  const latestDate = latestWeightEntry?.date ?? null;
  const weightDelta = latestWeightDelta(rangedData);

  return (
    <div className="space-y-5">
      <section className="border-b border-border pb-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="tactical-label">Recorded measurements</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-foreground">
              {compact ? 'Recent progress' : 'Progress tracking'}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{clientName}</p>
          </div>
          {!compact && (
            <Button type="button" size="sm" onClick={() => setShowAddEntry((value) => !value)}>
              <Plus className="mr-2 h-4 w-4" />
              Add entry
            </Button>
          )}
        </div>
      </section>

      {showAddEntry && (
        <section className="border-y border-border py-5" aria-label="New progress entry">
          <h3 className="font-display text-base font-semibold">Record a measurement</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="progress-weight">Weight (kg)</Label>
              <Input
                id="progress-weight"
                type="number"
                step="0.1"
                value={newEntry.weight ?? ''}
                onChange={(event) => setNewEntry((entry) => ({
                  ...entry,
                  weight: event.target.value === '' ? undefined : Number(event.target.value),
                }))}
              />
            </div>
            <div>
              <Label htmlFor="progress-body-fat">Body fat (%)</Label>
              <Input
                id="progress-body-fat"
                type="number"
                step="0.1"
                value={newEntry.bodyFat ?? ''}
                onChange={(event) => setNewEntry((entry) => ({
                  ...entry,
                  bodyFat: event.target.value === '' ? undefined : Number(event.target.value),
                }))}
              />
            </div>
            <div>
              <Label htmlFor="progress-adherence">Recorded nutrition adherence (%)</Label>
              <Input
                id="progress-adherence"
                type="number"
                min="0"
                max="100"
                value={newEntry.nutritionAdherence ?? ''}
                onChange={(event) => setNewEntry((entry) => ({
                  ...entry,
                  nutritionAdherence: event.target.value === '' ? undefined : Number(event.target.value),
                }))}
              />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Button type="button" onClick={handleAddEntry} disabled={isSaving}>
              {isSaving ? 'Saving…' : 'Save entry'}
            </Button>
            <Button type="button" variant="outline" onClick={() => setShowAddEntry(false)} disabled={isSaving}>Cancel</Button>
          </div>
        </section>
      )}

      {error && (
        <div className="border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Unable to load progress: {error}
        </div>
      )}

      {isLoading ? (
        <div className="border-y border-border py-12 text-center text-sm text-muted-foreground">Loading progress…</div>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-px border border-border bg-border">
            <div className="bg-card p-4">
              <p className="tactical-label">Latest weight</p>
              <p className="mt-2 font-display text-2xl font-semibold text-foreground">
                {latestWeight !== null ? `${latestWeight.toFixed(1)} kg` : '—'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{latestDate ? `Recorded ${latestDate}` : 'No measurement'}</p>
            </div>
            <div className="bg-card p-4">
              <p className="tactical-label">Change in range</p>
              <p className="mt-2 font-display text-2xl font-semibold text-foreground">
                {weightPoints.length >= 2
                  ? `${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} kg`
                  : 'Insufficient'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Between valid recorded weights</p>
            </div>
          </section>

          <div className="flex items-center gap-1 overflow-x-auto" aria-label="Progress date range">
            {([
              ['30', '30 days'],
              ['90', '90 days'],
              ['all', 'All'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRange(key)}
                aria-pressed={range === key}
                className={`shrink-0 border px-3 py-1.5 text-xs ${
                  range === key
                    ? 'border-primary/60 bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <HistoricalTrendChart
            title="Weight history"
            description="Recorded weight measurements only."
            points={weightPoints}
            unit="kg"
            targetValue={targetWeight}
            targetLabel="Goal weight"
            height={compact ? 220 : 300}
          />

          {!compact && (
            <section className="grid gap-5 md:grid-cols-2">
              <HistoricalTrendChart
                title="Body fat history"
                description="Recorded body-fat measurements only."
                points={bodyFatPoints}
                unit="%"
                height={220}
              />
              <TargetIndicator
                label="Goal weight"
                value={latestWeight}
                target={targetWeight ?? null}
                unit="kg"
                description="Measured weight compared with the athlete's recorded target."
              />
            </section>
          )}

          <section className="border-y border-border py-5" aria-label="Progress record history">
            <p className="tactical-label">Recorded history</p>
            {rangedData.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No records in this range.</p>
            ) : (
              <div className="mt-3 divide-y divide-border">
                {[...rangedData].reverse().slice(0, compact ? 4 : 8).map((entry) => (
                  <div key={entry.id} className="grid grid-cols-[92px_1fr] gap-3 py-3 text-sm">
                    <time className="text-muted-foreground">{entry.date}</time>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      {typeof entry.weight === 'number' && <span>{entry.weight.toFixed(1)} kg</span>}
                      {typeof entry.bodyFat === 'number' && <span>{entry.bodyFat.toFixed(1)}% body fat</span>}
                      {typeof entry.nutritionAdherence === 'number' && (
                        <span>{entry.nutritionAdherence}% recorded adherence</span>
                      )}
                      {!entry.weight && !entry.bodyFat && typeof entry.nutritionAdherence !== 'number' && (
                        <span className="text-muted-foreground">No measurement</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {!compact && (
            <section className="flex items-center gap-3 border-y border-border py-5 text-muted-foreground">
              <Camera className="h-5 w-5" />
              <p className="text-sm">Progress photos are not available in the current data source.</p>
            </section>
          )}
        </>
      )}
    </div>
  );
};
