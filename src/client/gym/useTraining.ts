import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabase.ts';
import { toRows, type Draft, type Exercise, type LoadType, type Session } from './training.ts';

const PAGE = 1000; // Supabase returns at most this many rows per request.

const SESSION =
  'id, date, session_type, start_time, duration_min, notes, source, ' +
  'training_session_exercises(exercise_id, position, load_type, notes, ' +
  'training_sets(position, reps, weight_kg, rpe, is_warmup, source))';

async function fetchSessions(): Promise<Session[]> {
  const sessions: Session[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from('training_sessions')
      .select(SESSION)
      .order('date', { ascending: false })
      .order('id', { ascending: false })
      .range(sessions.length, sessions.length + PAGE - 1);
    if (error) throw error;
    const page = data as unknown as Session[];
    for (const session of page) {
      session.training_session_exercises.sort((a, b) => a.position - b.position);
      for (const e of session.training_session_exercises) e.training_sets.sort((a, b) => a.position - b.position);
    }
    sessions.push(...page);
    if (page.length < PAGE) return sessions;
  }
}

async function fetchExercises(): Promise<Exercise[]> {
  const { data, error } = await supabase
    .from('training_exercises')
    .select('id, name, main_muscle, default_load_type')
    .eq('archived', false)
    .order('name');
  if (error) throw error;
  return data as Exercise[];
}

let inFlight: Promise<{ sessions: Session[]; exercises: Exercise[] }> | null = null;

/** Boxes that load at the same moment share one request. */
function fetchTraining() {
  inFlight ??= Promise.all([fetchSessions(), fetchExercises()])
    .then(([sessions, exercises]) => ({ sessions, exercises }))
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Every session, newest first, and the exercise library. */
export function useTraining() {
  const [data, setData] = useState<{ sessions: Session[]; exercises: Exercise[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setFailed(false);
    fetchTraining().then(
      (training) => {
        if (current) setData(training);
      },
      (error: unknown) => {
        console.error('Loading gym sessions failed', error);
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  const addExercise = useCallback(async (name: string, muscle: string, loadType: LoadType): Promise<Exercise> => {
    const { data: row, error } = await supabase
      .from('training_exercises')
      .insert({ name, main_muscle: muscle, default_load_type: loadType })
      .select('id, name, main_muscle, default_load_type')
      .single();
    if (error) throw error;
    const exercise = row as Exercise;
    setData((d) => d && { ...d, exercises: [...d.exercises, exercise].sort((a, b) => a.name.localeCompare(b.name)) });
    return exercise;
  }, []);

  return { data, failed, retry: () => setAttempt((n) => n + 1), addExercise };
}

export async function deleteSession(id: number) {
  // Its exercises and sets go with it.
  const { error } = await supabase.from('training_sessions').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Saves the whole session as a new one, then deletes the one it replaces. If
 * anything fails on the way, the new one is removed and the old one is intact.
 */
export async function saveSession(draft: Draft, replaces: number | null) {
  const { data: session, error } = await supabase
    .from('training_sessions')
    .insert({
      date: draft.date,
      session_type: draft.type.trim(),
      start_time: draft.startTime || null,
      duration_min: draft.duration ? Number(draft.duration) : null,
      notes: draft.notes.trim() || null,
      source: draft.source,
    })
    .select('id')
    .single();
  if (error) throw error;
  try {
    const rows = toRows(draft);
    if (rows.length > 0) {
      const { data: saved, error: exerciseError } = await supabase
        .from('training_session_exercises')
        .insert(rows.map(({ training_sets: _, ...row }) => ({ ...row, session_id: session.id })))
        .select('id, position');
      if (exerciseError) throw exerciseError;
      const ids = new Map(saved.map((row) => [row.position as number, row.id as number]));
      const sets = rows.flatMap((row) => row.training_sets.map((set) => ({ ...set, session_exercise_id: ids.get(row.position) })));
      if (sets.length > 0) {
        const { error: setError } = await supabase.from('training_sets').insert(sets);
        if (setError) throw setError;
      }
    }
    if (replaces !== null) await deleteSession(replaces);
  } catch (failure) {
    await deleteSession(session.id as number).catch((e: unknown) => console.error('Removing the half-saved session failed', e));
    throw failure;
  }
}
