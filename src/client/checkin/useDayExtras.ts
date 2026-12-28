import { useCallback, useEffect, useState } from 'react';
import type { ModuleDef } from '../../shared/module.ts';
import { deleteRecord, fetchRecords, saveRecord, sumsOf, type NewRecord, type RecordRow } from '../records/records.ts';
import { supabase } from '../supabase.ts';
import type { Entries } from './questions.ts';
import type { Day } from './useDay.ts';

export interface DaySession {
  id: number;
  session_type: string;
}

async function fetchExtras(date: string) {
  const [{ data, error }, records] = await Promise.all([
    supabase.from('training_sessions').select('id, session_type').eq('date', date).order('id'),
    fetchRecords(date, date),
  ]);
  if (error) throw error;
  return { sessions: data as DaySession[], records };
}

/** What a day holds besides its answers: gym sessions, and records such as meals. */
export function useDayExtras(date: string) {
  const [loaded, setLoaded] = useState<{ date: string; sessions: DaySession[]; records: RecordRow[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setFailed(false);
    fetchExtras(date).then(
      (extras) => {
        if (current) setLoaded({ date, ...extras });
      },
      (error: unknown) => {
        console.error('Loading the day’s sessions and records failed', error);
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [date, attempt]);

  const change = (on: string, update: (records: RecordRow[]) => RecordRow[]) =>
    setLoaded((current) => (current?.date === on ? { ...current, records: update(current.records) } : current));

  const extras = loaded?.date === date ? loaded : null;
  return {
    ready: extras !== null,
    failed,
    retry: useCallback(() => setAttempt((n) => n + 1), []),
    sessions: extras?.sessions ?? [],
    records: extras?.records ?? [],
    /** Both throw if they can't save. A null id adds a new record. */
    saveRecord: async (id: number | null, record: NewRecord) => {
      const saved = await saveRecord(id, record);
      change(record.date, (all) => (id === null ? [...all, saved] : all.map((r) => (r.id === id ? saved : r))));
    },
    removeRecord: async (record: RecordRow) => {
      await deleteRecord(record.id);
      change(record.date, (all) => all.filter((r) => r.id !== record.id));
    },
  };
}
export type DayExtras = ReturnType<typeof useDayExtras>;

/**
 * Fills in what the day's sessions and records already say: a logged session
 * means the gym was visited, and meals add up to the calories unless a total was typed.
 */
export function withExtras(day: Day, date: string, extras: DayExtras, enabled: ModuleDef[]): Day {
  const sums = new Map(sumsOf(extras.records, enabled).map((s) => [`${s.module_id}/${s.field_id}`, s]));
  return {
    ...day,
    entries: (moduleId, fieldIds, on = date) => {
      const entries: Entries = day.entries(moduleId, fieldIds, on);
      if (on !== date) return entries;
      for (const id of fieldIds) {
        const sum = sums.get(`${moduleId}/${id}`);
        if (sum && (entries[id]?.value ?? null) === null) entries[id] = { value: sum.value, source: sum.source };
        if (moduleId === 'training' && id === 'attended' && extras.sessions.length > 0) entries[id] = { value: true, source: 'measured' };
      }
      return entries;
    },
  };
}
