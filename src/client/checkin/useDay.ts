import { useCallback, useEffect, useState } from 'react';
import type { FieldValue, Source } from '../../shared/module.ts';
import { addDays, today } from '../../shared/dates.ts';
import { supabase } from '../supabase.ts';
import { flush, keyOf, queue, unsaved, type Change } from './saveQueue.ts';
import type { Entries, Entry } from './questions.ts';

const DAYS_BACK = 30; // Far enough to find a last value; small enough for one request.

type Row = Change & { value: FieldValue | null };

async function fetchRows(date: string): Promise<Map<string, Entry>> {
  await flush();
  const { data, error } = await supabase
    .from('daily_values')
    .select('date, module_id, field_id, value, source')
    .gte('date', addDays(date, -DAYS_BACK))
    .lte('date', date)
    .order('date', { ascending: false })
    .limit(1000);
  if (error) throw error;
  const rows = new Map((data as Row[]).map((r) => [keyOf(r), { value: r.value, source: r.source }]));
  return apply(rows, unsaved());
}

function apply(rows: Map<string, Entry>, changes: Change[]): Map<string, Entry> {
  const next = new Map(rows);
  for (const change of changes) {
    if (change.value === undefined) next.delete(keyOf(change));
    else next.set(keyOf(change), { value: change.value, source: change.source });
  }
  return next;
}

/** One day's answers, and the month before it. */
export function useDay(date: string) {
  const [loaded, setLoaded] = useState<{ date: string; rows: Map<string, Entry> } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setFailed(false);
    fetchRows(date).then(
      (rows) => {
        if (current) setLoaded({ date, rows });
      },
      (error: unknown) => {
        console.error('Loading the day failed', error);
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [date, attempt]);

  const rows = loaded?.date === date ? loaded.rows : null;
  const at = (day: string, moduleId: string, fieldId: string) =>
    rows?.get(keyOf({ date: day, module_id: moduleId, field_id: fieldId }));

  return {
    ready: rows !== null,
    failed,
    retry: useCallback(() => setAttempt((n) => n + 1), []),

    entries: (moduleId: string, fieldIds: string[], day = date): Entries =>
      Object.fromEntries(fieldIds.map((id) => [id, at(day, moduleId, id)])),

    /** The most recent value in the `days` days before this one. */
    last: (moduleId: string, fieldId: string, days = DAYS_BACK): FieldValue | undefined => {
      for (let i = 1; i <= days; i++) {
        const value = at(addDays(date, -i), moduleId, fieldId)?.value;
        if (value !== undefined && value !== null) return value;
      }
      return undefined;
    },

    update: (moduleId: string, patch: Record<string, { value: FieldValue | null | undefined; source: Source }>) => {
      const changes = Object.entries(patch).map(([field_id, entry]) => ({
        date, module_id: moduleId, field_id, ...entry,
      }));
      queue(changes);
      setLoaded((current) => current && { ...current, rows: apply(current.rows, changes) });
    },
  };
}

export type Day = ReturnType<typeof useDay>;

/** Today's date, refreshed when you come back to the app rather than halfway through an answer. */
export function useToday(): string {
  const [date, setDate] = useState(today);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setDate(today());
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return date;
}
