import { useCallback, useEffect, useState } from 'react';
import type { Source } from '../../shared/module.ts';
import { supabase } from '../supabase.ts';

export interface DailyRow {
  date: string;
  module_id: string;
  field_id: string;
  value: unknown;
  source: Source;
}

interface TargetRow {
  module_id: string;
  target_id: string;
  effective_from: string;
  value: number | null;
}

const PAGE = 1000; // Supabase returns at most this many rows per request.

async function fetchValues(from: string, to: string): Promise<DailyRow[]> {
  const rows: DailyRow[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from('daily_values')
      .select('date, module_id, field_id, value, source')
      .gte('date', from)
      .lte('date', to)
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

async function fetchTargets(to: string): Promise<TargetRow[]> {
  const { data, error } = await supabase
    .from('targets')
    .select('module_id, target_id, effective_from, value')
    .lte('effective_from', to)
    .order('effective_from');
  if (error) throw error;
  return data as TargetRow[];
}

export interface DailyData {
  rows: DailyRow[];
  /** Keyed "module/target": the value in force at the end of the period. */
  targets: Map<string, number | null>;
}

/** Keeps the previous data while a new period loads, so the charts don't flash. */
export function useDailyValues(from: string, to: string) {
  const [data, setData] = useState<DailyData | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setStatus('loading');
    Promise.all([fetchValues(from, to), fetchTargets(to)]).then(
      ([rows, targets]) => {
        if (!current) return;
        setData({ rows, targets: new Map(targets.map((t) => [`${t.module_id}/${t.target_id}`, t.value])) });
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

  return { data, status, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}
