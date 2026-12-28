import { expect, test } from 'vitest';
import { parseNumber, questionsFor, questionState, stepValue, withDerived, type Entries } from '../src/client/checkin/questions.ts';
import { modules } from '../src/client/registry.ts';
import { withParts, type FieldValue } from '../src/shared/module.ts';

const get = (id: string) => modules.find((m) => m.id === id)!;
const entries = (values: Record<string, FieldValue | null>): Entries =>
  Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { value, source: 'measured' }]));
const state = (id: string, values: Record<string, FieldValue | null>, options = {}) =>
  questionState(get(id).questions.find((q) => q.fields.length > 0)!, get(id), options, entries(values));

test('missing, skipped and zero are three different things', () => {
  expect(state('steps', {})).toBe('unanswered');
  expect(state('steps', { steps: null })).toBe('skipped');
  expect(state('steps', { steps: 0 })).toBe('answered');
});

test('only required fields count, or all of them if none are required', () => {
  expect(state('nutrition', { kcal: 2800 })).toBe('answered');
  expect(state('sleep', { hours: 7 })).toBe('answered');
  expect(state('sleep', { bedtime: '23:00' })).toBe('unanswered');
  expect(state('body-measurements', { waist: 80 })).toBe('answered');
});

test('a checklist needs an answer for every item', () => {
  const options = { items: ['A', 'B'] };
  expect(state('supplements', { taken: { A: true } }, options)).toBe('unanswered');
  expect(state('supplements', { taken: { A: true, B: false } }, options)).toBe('answered');
});

test('options and the last week decide what is asked', () => {
  const ids = (id: string, options: Record<string, boolean | string[]>, today = false, daysAgo = Infinity) =>
    questionsFor(get(id), options, () => (today ? 1 : undefined), (_, days) => daysAgo <= days).map((q) => q.id);
  expect(ids('energy-mood', { merged: true })).toEqual(['merged']);
  expect(ids('supplements', { items: [] })).toEqual([]);
  expect(ids('body-measurements', {})).toEqual(['measurements']);
  expect(ids('body-measurements', {}, false, 6)).toEqual([]);
  expect(ids('body-measurements', {}, false, 7)).toEqual(['measurements']);
  expect(ids('steps', {}, false, 1)).toEqual(['steps']);
  expect(ids('body-measurements', {}, true, 6)).toEqual(['measurements']);
});

test('sets and gym energy are asked only after a yes to the gym', () => {
  const ids = (attended: boolean | null | undefined, parts = ['attendance', 'sets', 'energy']) =>
    questionsFor(withParts(get('training'), parts), {}, (id) => (id === 'attended' ? attended : undefined), () => false).map((q) => q.id);
  expect(ids(undefined)).toEqual(['attended']);
  expect(ids(false)).toEqual(['attended']);
  expect(ids(null)).toEqual(['attended']);
  expect(ids(true)).toEqual(['attended', 'sets', 'energy']);
  // With attendance off there is nothing to wait for.
  expect(ids(undefined, ['sets'])).toEqual(['sets']);
});

test('sleep hours follow the times until they are typed over', () => {
  const sleep = get('sleep');
  expect(withDerived(sleep, entries({ bedtime: '23:00' }), { wakeTime: '07:00' })).toEqual({ wakeTime: '07:00', hours: 8 });
  const full = { bedtime: '23:00', wakeTime: '07:00' };
  expect(withDerived(sleep, entries({ ...full, hours: 8 }), { wakeTime: '06:00' })).toEqual({ wakeTime: '06:00', hours: 7 });
  expect(withDerived(sleep, entries({ ...full, hours: 7.2 }), { wakeTime: '06:00' })).toEqual({ wakeTime: '06:00' });
  expect(withDerived(sleep, entries({ ...full, hours: 8 }), { wakeTime: undefined })).toEqual({ wakeTime: undefined, hours: undefined });
  expect(withDerived(sleep, entries({ hours: 6 }), { bedtime: '23:00' })).toEqual({ bedtime: '23:00' });
});

test('steppers start from the last value and stay in range', () => {
  const weight = get('bodyweight').fields.weight!;
  expect(stepValue(weight, undefined, 82.3, 1)).toBe(82.3);
  expect(stepValue(weight, 82.3, undefined, 1)).toBe(82.4);
  expect(stepValue(get('steps').fields.steps!, 0, undefined, -1)).toBe(0);
  expect(parseNumber(weight, '82,4')).toBe(82.4);
  expect(parseNumber(weight, '8')).toBeNull();
  expect(parseNumber(weight, '1e2')).toBeNull();
});
