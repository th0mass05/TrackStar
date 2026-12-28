import type { Source } from '../../shared/module.ts';

export const LOADS = {
  barbell: { label: 'Barbell', unit: 'kg' },
  per_dumbbell: { label: 'Per dumbbell', unit: 'kg per dumbbell' },
  per_side: { label: 'Per side', unit: 'kg per side' },
  stack: { label: 'Stack', unit: 'kg' },
  plate_loaded: { label: 'Plate-loaded', unit: 'kg' },
  bodyweight: { label: 'Bodyweight', unit: 'kg added' },
} as const;
export type LoadType = keyof typeof LOADS;

export const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core'];

export interface Exercise {
  id: number;
  name: string;
  main_muscle: string;
  default_load_type: LoadType;
}

export interface SetRow {
  position: number;
  reps: number;
  weight_kg: number | null;
  rpe: number | null;
  is_warmup: boolean;
  source: Source;
}

export interface SessionExercise {
  exercise_id: number;
  position: number;
  load_type: LoadType;
  notes: string | null;
  training_sets: SetRow[];
}

export interface Session {
  id: number;
  date: string;
  session_type: string;
  start_time: string | null;
  duration_min: number | null;
  notes: string | null;
  source: Source;
  training_session_exercises: SessionExercise[];
}

/** A set being edited. Only ticked sets are saved. */
export interface DraftSet {
  weight: string;
  reps: string;
  warmup: boolean;
  rpe: number | null;
  source: Source;
  done: boolean;
}

export interface DraftExercise {
  key: string;
  exerciseId: number;
  loadType: LoadType;
  notes: string | null;
  sets: DraftSet[];
  /** Logged without any sets, so it is kept that way. */
  noSets: boolean;
}

export interface Draft {
  date: string;
  type: string;
  startTime: string;
  duration: string;
  notes: string;
  source: Source;
  exercises: DraftExercise[];
}

export function emptyDraft(date: string): Draft {
  return { date, type: '', startTime: '', duration: '', notes: '', source: 'measured', exercises: [] };
}

const BLANK_SET: DraftSet = { weight: '', reps: '', warmup: false, rpe: null, source: 'measured', done: false };

function toDraftExercise(e: SessionExercise, done: boolean): DraftExercise {
  return {
    key: crypto.randomUUID(),
    exerciseId: e.exercise_id,
    loadType: e.load_type,
    notes: done ? e.notes : null,
    noSets: done && e.training_sets.length === 0,
    sets: e.training_sets.map((s) => ({
      weight: s.weight_kg === null ? '' : String(s.weight_kg),
      reps: String(s.reps),
      warmup: s.is_warmup,
      // How hard a set felt, and whether it was a guess, belong to that day only.
      rpe: done ? s.rpe : null,
      source: done ? s.source : 'measured',
      done,
    })),
  };
}

export function draftOf(session: Session): Draft {
  return {
    date: session.date,
    type: session.session_type,
    startTime: session.start_time?.slice(0, 5) ?? '',
    duration: session.duration_min === null ? '' : String(session.duration_min),
    notes: session.notes ?? '',
    source: session.source,
    exercises: session.training_session_exercises.map((e) => toDraftExercise(e, true)),
  };
}

/** The exercises of the last session of this type, unticked. Sessions are newest first. */
export function prefill(sessions: Session[], type: string): DraftExercise[] {
  const last = sessions.find(
    (s) => s.session_type.toLowerCase() === type.toLowerCase() && s.training_session_exercises.length > 0,
  );
  return (last?.training_session_exercises ?? []).map((e) => withASet(toDraftExercise(e, false)));
}

/** An exercise to add, with the sets from the last time it was done. */
export function prefillExercise(sessions: Session[], exercise: Exercise): DraftExercise {
  for (const session of sessions) {
    const last = session.training_session_exercises.find((e) => e.exercise_id === exercise.id && e.training_sets.length > 0);
    if (last) return toDraftExercise(last, false);
  }
  return withASet({ key: crypto.randomUUID(), exerciseId: exercise.id, loadType: exercise.default_load_type, notes: null, sets: [], noSets: false });
}

function withASet(e: DraftExercise): DraftExercise {
  return e.sets.length > 0 ? e : { ...e, sets: [BLANK_SET] };
}

export function nextSet(sets: DraftSet[]): DraftSet {
  const last = sets.at(-1);
  return last ? { ...BLANK_SET, weight: last.weight, reps: last.reps } : BLANK_SET;
}

/** null = blank; undefined = not a weight. */
export function parseWeight(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  return /^(\d+(\.\d*)?|\.\d+)$/.test(t) && Number(t) <= 2000 ? Number(t) : undefined;
}

export function parseReps(text: string): number | undefined {
  const n = /^\d{1,4}$/.test(text.trim()) ? Number(text) : 0;
  return n > 0 ? n : undefined;
}

export function isValid(set: DraftSet): boolean {
  return parseWeight(set.weight) !== undefined && parseReps(set.reps) !== undefined;
}

/** Changing a set's numbers makes it a measured one, and unticks it if they no longer make sense. */
export function changeSet(set: DraftSet, change: Partial<Pick<DraftSet, 'weight' | 'reps'>>): DraftSet {
  const next: DraftSet = { ...set, ...change, source: 'measured' };
  // Reps are typed once the set is done, so that ticks it.
  return { ...next, done: isValid(next) && (set.done || change.reps !== undefined) };
}

export function countDone(draft: Draft): number {
  return draft.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
}

/** What will be stored: ticked sets only, and no exercise left empty by that. */
export function toRows(draft: Draft): SessionExercise[] {
  return draft.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => e.sets.length > 0 || e.noSets)
    .map((e, i) => ({
      exercise_id: e.exerciseId,
      position: i + 1,
      load_type: e.loadType,
      notes: e.notes,
      training_sets: e.sets.map((s, j) => ({
        position: j + 1,
        reps: parseReps(s.reps)!,
        weight_kg: parseWeight(s.weight) ?? null,
        rpe: s.rpe,
        is_warmup: s.warmup,
        source: s.source,
      })),
    }));
}

/** Epley's estimate of the most you could lift once. */
export function oneRepMax(weight: number, reps: number): number {
  return weight * (1 + reps / 30);
}

export interface ExerciseDay {
  sessionId: number;
  date: string;
  sets: SetRow[];
  /** Estimated 1RM, or reps for a bodyweight exercise. null if no set has the numbers for it. */
  score: number | null;
  best: SetRow | null;
}

export interface Progress {
  /** Weights entered in different ways can't be compared, so only the latest way counts. */
  loadType: LoadType;
  /** Newest first. */
  days: ExerciseDay[];
  record: ExerciseDay | null;
}

export function progressFor(sessions: Session[], exerciseId: number): Progress | null {
  const done = sessions.flatMap((s) =>
    s.training_session_exercises
      .filter((e) => e.exercise_id === exerciseId && e.training_sets.length > 0)
      .map((e) => ({ session: s, e })),
  );
  if (!done[0]) return null;
  const loadType = done[0].e.load_type;
  const scoreOf = (s: SetRow) =>
    loadType === 'bodyweight' ? s.reps : s.weight_kg === null ? null : oneRepMax(s.weight_kg, s.reps);

  const days = done
    .filter(({ e }) => e.load_type === loadType)
    .map(({ session, e }) => {
      let best: SetRow | null = null;
      let score: number | null = null;
      for (const set of e.training_sets) {
        const value = set.is_warmup ? null : scoreOf(set);
        if (value !== null && (score === null || value > score)) [best, score] = [set, value];
      }
      return { sessionId: session.id, date: session.date, sets: e.training_sets, best, score };
    });
  const record = days.reduce<ExerciseDay | null>(
    // On a tie, the first time it was reached.
    (top, day) => (day.score !== null && (top === null || day.score >= top.score!) ? day : top),
    null,
  );
  return { loadType, days, record };
}

export function formatSet(set: Pick<SetRow, 'weight_kg' | 'reps'>): string {
  return set.weight_kg === null ? `${set.reps} reps` : `${set.weight_kg} × ${set.reps}`;
}

/** Sets with the same weight and reps counted together, in the order they were first done. */
export function groupSets(sets: SetRow[]): { text: string; warmup: boolean }[] {
  const groups = Map.groupBy(sets, (s) => `${s.is_warmup ? 'warm-up ' : ''}|${formatSet(s)}`);
  return [...groups].map(([key, same]) => {
    const [kind, set] = key.split('|');
    return { text: `${same.length} ${kind}${same.length === 1 ? 'set' : 'sets'} of ${set}`, warmup: same[0]!.is_warmup };
  });
}

/** Session types already used, most recent first, or common ones to start with. */
export function sessionTypes(sessions: Session[]): string[] {
  const used = [...new Set(sessions.map((s) => s.session_type))].filter((t) => t !== 'Unknown');
  return used.length > 0 ? used : ['Upper', 'Lower', 'Push', 'Pull', 'Legs'];
}
