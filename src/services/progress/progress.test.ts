import { describe, it, expect } from 'vitest';
import {
  latestWeightDelta,
  averageAdherence,
  todayIso,
  mergeProgressEntryInput,
  type ProgressEntryView,
} from './index';

const entry = (date: string, weight: number, adherence: number, bodyFat?: number): ProgressEntryView => ({
  id: `id-${date}`,
  date,
  weight,
  bodyFat,
  nutritionAdherence: adherence,
});

describe('latestWeightDelta', () => {
  it('returns 0 for empty list', () => {
    expect(latestWeightDelta([])).toBe(0);
  });

  it('returns 0 for single entry', () => {
    expect(latestWeightDelta([entry('2026-06-10', 80, 90)])).toBe(0);
  });

  it('returns positive delta when weight increased', () => {
    const entries = [
      entry('2026-06-01', 80, 90),
      entry('2026-06-08', 79.5, 90),
      entry('2026-06-10', 80.3, 90),
    ];
    expect(latestWeightDelta(entries)).toBeCloseTo(0.8, 5);
  });

  it('returns negative delta when weight decreased', () => {
    const entries = [
      entry('2026-06-01', 82, 90),
      entry('2026-06-10', 80.5, 90),
    ];
    expect(latestWeightDelta(entries)).toBeCloseTo(-1.5, 5);
  });
});

describe('averageAdherence', () => {
  it('returns 0 for empty list', () => {
    expect(averageAdherence([])).toBe(0);
  });

  it('rounds to nearest integer', () => {
    const entries = [
      entry('2026-06-01', 80, 80),
      entry('2026-06-02', 80, 90),
      entry('2026-06-03', 80, 95),
    ];
    // (80 + 90 + 95) / 3 = 88.33 → 88
    expect(averageAdherence(entries)).toBe(88);
  });

  it('handles single entry', () => {
    expect(averageAdherence([entry('2026-06-01', 80, 75)])).toBe(75);
  });

  it('ignores missing adherence and weight measurements', () => {
    const entries: ProgressEntryView[] = [
      { id: '1', date: '2026-06-01' },
      { id: '2', date: '2026-06-02', weight: 80, nutritionAdherence: 90 },
      { id: '3', date: '2026-06-03', nutritionAdherence: undefined },
    ];
    expect(latestWeightDelta(entries)).toBe(0);
    expect(averageAdherence(entries)).toBe(90);
  });
});

describe('todayIso', () => {
  it('returns YYYY-MM-DD format', () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('pads month and day with leading zeros', () => {
    // Mock the date to 2026-01-05
    const RealDate = Date;
    const mockDate = new RealDate('2026-01-05T10:00:00Z');
    // @ts-expect-error — overriding for test
    global.Date = class extends RealDate { constructor(...args: unknown[]) { return args.length ? new RealDate(args[0] as string) : mockDate; } };
    try {
      expect(todayIso()).toBe('2026-01-05');
    } finally {
      global.Date = RealDate;
    }
  });
});

describe('mergeProgressEntryInput', () => {
  const existing: ProgressEntryView = {
    id: 'entry-1',
    date: '2026-12-02',
    weight: 80,
    bodyFat: 18,
    nutritionAdherence: 92,
  };

  it('preserves existing measurements when a partial entry omits fields', () => {
    expect(mergeProgressEntryInput(existing, {
      clientId: 'client-1',
      date: '2026-12-02',
      weight: 81,
    })).toEqual({
      weight_kg: 81,
      body_fat_pct: 18,
      nutrition_adherence_pct: 92,
      notes: null,
    });
  });

  it('only clears a field when the caller explicitly provides null', () => {
    expect(mergeProgressEntryInput(existing, {
      clientId: 'client-1',
      date: '2026-12-02',
      bodyFat: null,
    })).toEqual({
      weight_kg: 80,
      body_fat_pct: null,
      nutrition_adherence_pct: 92,
      notes: null,
    });
  });

  it('uses null for absent fields on a new entry', () => {
    expect(mergeProgressEntryInput(null, {
      clientId: 'client-1',
      date: '2026-12-02',
      weight: 80,
    })).toEqual({
      weight_kg: 80,
      body_fat_pct: null,
      nutrition_adherence_pct: null,
      notes: null,
    });
  });
});
