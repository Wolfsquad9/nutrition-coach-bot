import { describe, expect, it } from 'vitest';
import {
  buildHistoricalTrendPoints,
  filterProgressEntriesByRange,
} from '@/components/visualisation/progressRanges';
import type { ProgressEntryView } from '@/services/progress';

describe('progress date ranges', () => {
  const entries: ProgressEntryView[] = [
    { id: '1', date: '2026-01-01', weight: 82 },
    { id: '2', date: '2026-02-01', weight: 81 },
    { id: '3', date: '2026-03-01', weight: 80 },
  ];

  it('filters records by the selected 30-day range', () => {
    const filtered = filterProgressEntriesByRange(entries, '30', new Date('2026-03-15T12:00:00'));
    expect(filtered.map((entry) => entry.date)).toEqual(['2026-03-01']);
  });

  it('includes all records when all is selected', () => {
    const filtered = filterProgressEntriesByRange(entries, 'all', new Date('2026-03-15T12:00:00'));
    expect(filtered).toHaveLength(3);
  });

  it('builds chronological points and preserves missing measurements as gaps', () => {
    const points = buildHistoricalTrendPoints([
      { id: '3', date: '2026-03-01', weight: 80 },
      { id: '1', date: '2026-01-01' },
      { id: '2', date: '2026-02-01', weight: 81 },
    ], 'weight');
    expect(points).toEqual([
      { date: '2026-01-01', value: null },
      { date: '2026-02-01', value: 81 },
      { date: '2026-03-01', value: 80 },
    ]);
  });
});
