import type { ProgressEntryView } from '@/services/progress';

export type ProgressRangeKey = '30' | '90' | 'all';
export type ProgressTrendField = 'weight' | 'bodyFat';

export function buildHistoricalTrendPoints(
  entries: readonly ProgressEntryView[],
  field: ProgressTrendField,
): Array<{ date: string; value: number | null }> {
  return [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => ({
      date: entry.date,
      value: typeof entry[field] === 'number' ? entry[field] as number : null,
    }));
}

export function filterProgressEntriesByRange(
  entries: readonly ProgressEntryView[],
  range: ProgressRangeKey,
  now: Date = new Date(),
): ProgressEntryView[] {
  if (range === 'all') return [...entries];
  const cutoff = new Date(now);
  cutoff.setHours(12, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - Number(range));
  const cutoffIso = [
    cutoff.getFullYear(),
    String(cutoff.getMonth() + 1).padStart(2, '0'),
    String(cutoff.getDate()).padStart(2, '0'),
  ].join('-');
  return entries.filter((entry) => entry.date >= cutoffIso);
}
