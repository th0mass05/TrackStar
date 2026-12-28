import { expect, test } from 'vitest';
import { changeSet, countDone, draftOf, emptyDraft, groupSets, nextSet, prefill, progressFor, toRows, type LoadType, type Session } from '../src/client/gym/training.ts';

type S = [weight: number | null, reps: number, warmup?: boolean];
const session = (id: number, type: string, sets: S[], load: LoadType = 'barbell'): Session => ({
  id, date: `2026-01-0${id}`, session_type: type, start_time: '18:30:00', duration_min: 60, notes: 'n', source: 'measured',
  training_session_exercises: [{
    exercise_id: 1, position: 1, load_type: load, notes: 'grip',
    training_sets: sets.map(([weight_kg, reps, w], i) => ({ position: i + 1, reps, weight_kg, rpe: 8, is_warmup: w ?? false, source: 'estimated' })),
  }],
});

test('opening and saving a session changes nothing', () => {
  const s = session(1, 'Push', [[60, 10, true], [80, 5], [null, 8]]);
  expect(toRows(draftOf(s))).toEqual(s.training_session_exercises);
  const visit = { ...s, training_session_exercises: [{ ...s.training_session_exercises[0]!, training_sets: [] }] };
  expect(toRows(draftOf(visit))).toEqual(visit.training_session_exercises);
});

test('a prefilled session saves nothing until sets are ticked', () => {
  const draft = { ...emptyDraft('2026-01-09'), type: 'push', exercises: prefill([session(2, 'Pull', [[50, 5]]), session(1, 'Push', [[80, 5]])], 'push') };
  expect(draft.exercises[0]!.sets[0]).toMatchObject({ weight: '80', reps: '5', done: false, rpe: null, source: 'measured' });
  expect(countDone(draft)).toBe(0);
  expect(toRows(draft)).toEqual([]);
});

test('typing reps ticks a set, typing a weight does not, and nonsense unticks it', () => {
  const blank = nextSet([]);
  const weighed = changeSet(blank, { weight: '82,5' });
  expect(weighed.done).toBe(false);
  const done = changeSet(weighed, { reps: '5' });
  expect(done.done).toBe(true);
  expect(changeSet(done, { reps: '0' }).done).toBe(false);
  expect(changeSet(done, { weight: 'x' }).done).toBe(false);
});

test('progress uses estimated 1RM, ignores warm-ups and never mixes load types', () => {
  const sessions = [session(4, 'Push', [[100, 1, true], [80, 6]]), session(3, 'Push', [[90, 3], [80, 6]]), session(2, 'Push', [[200, 5]], 'per_side')];
  const p = progressFor(sessions, 1)!;
  expect(p.days.map((d) => d.score)).toEqual([96, expect.closeTo(99)]);
  expect(p.record).toMatchObject({ date: '2026-01-03', best: { weight_kg: 90, reps: 3 } });
  expect(progressFor([session(1, 'Core', [[null, 12], [5, 8]], 'bodyweight')], 1)!.record!.score).toBe(12);
  expect(progressFor(sessions, 2)).toBeNull();
});

test('identical sets are counted together, warm-ups apart', () => {
  const texts = (sets: S[]) => groupSets(session(1, 'Push', sets).training_session_exercises[0]!.training_sets).map((g) => g.text);
  expect(texts([[80, 5], [80, 5]])).toEqual(['2 sets of 80 × 5']);
  expect(texts([[80, 5, true], [80, 5], [70, 10], [80, 5]])).toEqual(['1 warm-up set of 80 × 5', '2 sets of 80 × 5', '1 set of 70 × 10']);
  expect(texts([[null, 12], [null, 12]])).toEqual(['2 sets of 12 reps']);
});
