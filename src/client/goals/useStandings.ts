import { useEffect, useState } from 'react';
import { addDays, today } from '../../shared/dates.ts';
import { fetchValues } from '../dashboard/useDailyValues.ts';
import { progressFor, type Exercise, type Session } from '../gym/training.ts';
import type { Milestone } from './goals.ts';

/** How long before a goal began a value still counts as its starting point. */
const LOOK_BACK = 60;

export type Dated = { date: string; value: number }[];

/** The logged values of each "module/field" since shortly before `from`, oldest first. */
export async function fetchHistory(fields: string[], from: string): Promise<Map<string, Dated>> {
  const lists = await Promise.all([...new Set(fields)].map(async (of) => {
    const [module_id = '', field_id = ''] = of.split('/');
    const rows = await fetchValues(addDays(from, -LOOK_BACK), today(), { module_id, field_id });
    return [of, rows.flatMap((r) => (typeof r.value === 'number' ? [{ date: r.date, value: r.value }] : []))] as const;
  }));
  return new Map(lists);
}

export function useHistory(fields: string[], from: string) {
  const [history, setHistory] = useState<Map<string, Dated> | null>(null);
  const key = [...new Set(fields)].sort().join();
  useEffect(() => {
    let current = true;
    fetchHistory(key ? key.split(',') : [], from).then(
      (loaded) => {
        if (current) setHistory(loaded);
      },
      (error: unknown) => console.error('Loading goal progress failed', error),
    );
    return () => {
      current = false;
    };
  }, [key, from]);
  return history;
}

/** An exercise's best estimated 1RM each day it was done, or best reps if it uses bodyweight. */
export function strengthHistory(training: { sessions: Session[]; exercises: Exercise[] }, name: string): { unit: string; values: Dated } {
  const exercise = training.exercises.find((e) => e.name.toLowerCase() === name.trim().toLowerCase());
  const progress = exercise && progressFor(training.sessions, exercise.id);
  const byReps = (progress?.loadType ?? exercise?.default_load_type) === 'bodyweight';
  return {
    unit: byReps ? 'reps' : 'kg',
    values: (progress?.days ?? []).flatMap((d) => (d.score === null ? [] : [{ date: d.date, value: d.score }])).reverse(),
  };
}

export const fieldsIn = (milestones: Milestone[]) => milestones.filter((m) => m.kind !== 'strength').map((m) => m.of);
