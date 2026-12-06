/**
 * Client progress entries service — Supabase CRUD.
 *
 * Replaces localStorage-based storage in ProgressTracker.tsx (C1, 3/3).
 *
 * - One row per (client_id, recorded_on) — enforced by unique index,
 *   so adding a measurement for "today" upserts instead of duplicating.
 * - RLS: coaches and clients can both read/write, scoped to rows
 *   they own (see migration).
 * - Returns `{ data, error }` for caller-friendly error handling.
 */

import { supabase } from '@/integrations/supabase/client';
import type { ClientProgressEntry, ProgressEntryView, ProgressEntryId } from './types';
export type { ProgressEntryView } from './types';

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

export async function fetchProgressEntries(
  clientId: string,
  limit = 365
): Promise<{ data: ProgressEntryView[] | null; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('client_progress_entries')
      .select('*')
      .eq('client_id', clientId)
      .order('recorded_on', { ascending: true })
      .limit(limit);

    if (error) return { data: null, error: error.message };
    return { data: (data ?? []).map(rowToView), error: null };
  } catch (err: unknown) {
    return { data: null, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

export interface UpsertProgressEntryInput {
  clientId: string;
  date: string;             // YYYY-MM-DD
  weight?: number | null;
  bodyFat?: number | null;
  nutritionAdherence?: number | null;
  notes?: string | null;
}

export function mergeProgressEntryInput(
  existing: ProgressEntryView | null,
  input: UpsertProgressEntryInput,
): {
  weight_kg: number | null;
  body_fat_pct: number | null;
  nutrition_adherence_pct: number | null;
  notes: string | null;
} {
  return {
    weight_kg: input.weight === undefined
      ? (existing?.weight ?? null)
      : input.weight,
    body_fat_pct: input.bodyFat === undefined
      ? (existing?.bodyFat ?? null)
      : input.bodyFat,
    nutrition_adherence_pct: input.nutritionAdherence === undefined
      ? (existing?.nutritionAdherence ?? null)
      : input.nutritionAdherence,
    notes: input.notes === undefined
      ? (existing?.notes ?? null)
      : input.notes,
  };
}

/**
 * Insert or update an entry for (client_id, recorded_on).
 * The unique index on (client_id, recorded_on) means the database
 * enforces idempotency — no client-side dedup needed.
 */
export async function upsertProgressEntry(
  input: UpsertProgressEntryInput
): Promise<{ data: ProgressEntryView | null; error: string | null }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { data: null, error: 'Not authenticated' };

    const { data: existingRow, error: existingError } = await supabase
      .from('client_progress_entries')
      .select('*')
      .eq('client_id', input.clientId)
      .eq('recorded_on', input.date)
      .maybeSingle();

    if (existingError) return { data: null, error: existingError.message };

    const existing = existingRow
      ? rowToView(existingRow as ClientProgressEntry)
      : null;
    const merged = mergeProgressEntryInput(existing, input);

    const row = {
      client_id: input.clientId,
      recorded_on: input.date,
      ...merged,
      created_by: user.id,
    };

    const { data, error } = await supabase
      .from('client_progress_entries')
      .upsert(row, { onConflict: 'client_id,recorded_on' })
      .select()
      .single();

    if (error) return { data: null, error: error.message };
    return { data: rowToView(data as ClientProgressEntry), error: null };
  } catch (err: unknown) {
    return { data: null, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

export async function deleteProgressEntry(
  entryId: ProgressEntryId
): Promise<{ success: boolean; error: string | null }> {
  try {
    const { error } = await supabase
      .from('client_progress_entries')
      .delete()
      .eq('id', entryId);

    if (error) return { success: false, error: error.message };
    return { success: true, error: null };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

// ---------------------------------------------------------------------------
// Pure helpers (unit-testable)
// ---------------------------------------------------------------------------

function rowToView(row: ClientProgressEntry): ProgressEntryView {
  return {
    id: row.id,
    date: row.recorded_on,
    weight: row.weight_kg ?? undefined,
    bodyFat: row.body_fat_pct ?? undefined,
    nutritionAdherence: row.nutrition_adherence_pct ?? undefined,
    notes: row.notes ?? undefined,
  };
}

/**
 * Pure helper used by both the service and the (future) refactored
 * ProgressTracker component. Computes the latest weight delta from
 * a chronologically-sorted list of entries.
 *
 * Returns 0 when fewer than 2 entries exist.
 */
export function latestWeightDelta(entries: readonly ProgressEntryView[]): number {
  const weighted = entries
    .filter((entry): entry is ProgressEntryView & { weight: number } => typeof entry.weight === 'number');
  if (weighted.length < 2) return 0;
  const latest = weighted[weighted.length - 1].weight;
  const previous = weighted[weighted.length - 2].weight;
  return latest - previous;
}

/**
 * Average nutrition adherence across all entries.
 * Returns 0 when entries is empty.
 */
export function averageAdherence(entries: readonly ProgressEntryView[]): number {
  const recorded = entries
    .map((entry) => entry.nutritionAdherence)
    .filter((value): value is number => typeof value === 'number');
  if (recorded.length === 0) return 0;
  const sum = recorded.reduce((acc, value) => acc + value, 0);
  return Math.round(sum / recorded.length);
}

/**
 * Today's date in YYYY-MM-DD format, local time.
 * Used as default `recorded_on` for new entries.
 */
export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
