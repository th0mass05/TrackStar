import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Source } from '../../shared/module.ts';
import { flush } from '../checkin/saveQueue.ts';
import { fetchRecords, sumsOf } from '../records/records.ts';
import { modules } from '../registry.ts';
import { supabase } from '../supabase.ts';
import { fetchTargets, type Targets } from '../targets.ts';

export interface DailyRow {
  date: string;
  module_id: string;
  field_id: string;
  value: unknown;
  source: Source;
  /** Added up from the day's records rather than typed, so there is nothing to delete. */
  calculated?: boolean;
}

const PAGE = 1000; // Supabase returns at most this many rows per request.
const keyOf = (r: DailyRow) => `${r.date}/${r.module_id}/${r.field_id}`;

/** Skipped answers are left out. */
export async function fetchValues(from: string, to: string, of?: { module_id: string; field_id: string }): Promise<DailyRow[]> {
  await flush(); // Include an answer just given in the check-in.
  const rows: DailyRow[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from('daily_values')
      .select('date, module_id, field_id, value, source')
      .gte('date', from)
      .lte('date', to)
      .match(of ?? {})
      .not('value', 'is', null)
      .order('date')
      .order('module_id')
      .order('field_id')
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...(data as DailyRow[]));
    if (data.length < PAGE) return rows;
  }
}

/** Totals from records, for days without a typed one. */
export function withSums(rows: DailyRow[], sums: DailyRow[]): DailyRow[] {
  const typed = new Set(rows.map(keyOf));
  return [...rows, ...sums.filter((s) => !typed.has(keyOf(s))).map((s) => ({ ...s, calculated: true }))];
}

/** Typed values and sums, kept apart so that deleting a typed one brings its sum back. */
export async function fetchDaily(from: string, to: string) {
  const [rows, records] = await Promise.all([fetchValues(from, to), fetchRecords(from, to)]);
  return { rows, sums: sumsOf(records, modules) };
}

export interface DailyData {
  rows: DailyRow[];
  /** In force at the end of the period. */
  targets: Targets;
}

/** Keeps the previous data while a new period loads, so the charts don't flash. */
export function useDailyValues(from: string, to: string) {
  const [loaded, setLoaded] = useState<{ rows: DailyRow[]; sums: DailyRow[]; targets: Targets } | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setStatus('loading');
    Promise.all([fetchDaily(from, to), fetchTargets(to)]).then(
      ([daily, targets]) => {
        if (!current) return;
        setLoaded({ ...daily, targets });
        setStatus('ready');
      },
      (error: unknown) => {
        console.error('Loading daily values failed', error);
        if (current) setStatus('failed');
      },
    );
    return () => {
      current = false;
    };
  }, [from, to, attempt]);

  const setRow = useCallback((row: DailyRow, value: unknown) => {
    setLoaded((current) => {
      if (!current) return current;
      const others = current.rows.filter((r) => keyOf(r) !== keyOf(row));
      return { ...current, rows: value === null ? others : [...others, { ...row, value }] };
    });
  }, []);

  /** Throws if it can't be saved, leaving the charts as they were. */
  const save = useCallback(async (row: DailyRow) => {
    const { error } = await supabase
      .from('daily_values')
      .upsert(row, { onConflict: 'user_id,date,module_id,field_id' });
    if (error) throw error;
    setRow(row, row.value);
  }, [setRow]);

  /** Removes the row, so the day counts as never answered. */
  const remove = useCallback(async (row: DailyRow) => {
    const { error } = await supabase
      .from('daily_values')
      .delete()
      .match({ date: row.date, module_id: row.module_id, field_id: row.field_id });
    if (error) throw error;
    setRow(row, null);
  }, [setRow]);

  const data = useMemo<DailyData | null>(
    () => loaded && { rows: withSums(loaded.rows, loaded.sums), targets: loaded.targets },
    [loaded],
  );
  return { data, status, save, remove, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}
