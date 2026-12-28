import { expect, test } from 'vitest';
import { COLOURS, defaultBoxes, moveBox, parseBoxes } from '../src/client/dashboard/boxes.ts';
import { histogram, niceTicks, rollingAverage, segments, weeklyRate, type Day } from '../src/client/dashboard/series.ts';
import { modules } from '../src/client/registry.ts';
import { addDays, daysBetween, isDate } from '../src/shared/dates.ts';

const days = (...values: (number | null)[]): Day[] =>
  values.map((value, i) => ({ date: addDays('2026-01-01', i), value, estimated: false }));

test('the rolling average skips missing days and needs three logged ones', () => {
  expect(rollingAverage(days(80, null, 82, null, 84))).toEqual([null, null, null, null, 82]);
});

test('the weekly rate compares two weeks, and is absent when one is too sparse', () => {
  const week = (v: number) => Array<number>(7).fill(v);
  expect(weeklyRate(days(...week(80), ...week(80.4)))?.change).toBeCloseTo(0.4);
  expect(weeklyRate(days(...week(80), ...week(80.4)))?.percent).toBeCloseTo(0.5);
  expect(weeklyRate(days(null, null, null, null, null, 80, 80, ...week(81)))).toBeNull();
  expect(weeklyRate(days(...week(80)))).toBeNull();
});

test('lines bridge short gaps and break at long ones', () => {
  expect(segments([1, null, null, 2, null, null, null, 3], 2)).toEqual([[0, 3], [7]]);
  expect(segments([null, null], 2)).toEqual([]);
});

test('ticks enclose the data on round numbers', () => {
  expect(niceTicks(80.1, 81.9)).toEqual([80, 80.5, 81, 81.5, 82]);
  expect(niceTicks(0, 11200)).toEqual([0, 5000, 10000, 15000]);
  expect(niceTicks(80, 80).length).toBeGreaterThan(1);
});

test('histograms count every value once', () => {
  expect(histogram([1, 2, 2, 5], true).map((b) => b.count)).toEqual([1, 2, 0, 0, 1]);
  const values = [7.1, 7.2, 7.3, 8, 6.4, 9.9, 0.3, 0.6];
  expect(histogram(values, false).reduce((n, b) => n + b.count, 0)).toBe(values.length);
  expect(histogram([80, 80], false).map((b) => b.count)).toEqual([2]);
});

test('default boxes cover the chartable modules and survive saving', () => {
  const boxes = defaultBoxes(modules);
  expect(boxes.map((b) => b.fieldId)).toEqual([
    'weight', 'hours', 'quality', 'energy', 'mood', 'stress', 'steps', 'kcal', 'protein',
    'hours', 'litres', 'units', 'waist',
  ]);
  expect(parseBoxes(JSON.parse(JSON.stringify(boxes)))).toEqual(boxes);
});

test('unknown saved settings fall back instead of breaking the page', () => {
  const [box] = parseBoxes([{ id: 'a', moduleId: 'steps', fieldId: 'steps', chart: 'pie', colour: 'beige' }, null, {}]);
  expect(box).toMatchObject({ chart: 'line', colour: COLOURS[0], wide: false });
  expect(parseBoxes('nonsense')).toEqual([]);
});

test('moving a box skips hidden ones', () => {
  const boxes = defaultBoxes(modules).slice(0, 3);
  const [a, b, c] = boxes;
  const visible = (box: { id: string }) => box.id !== b!.id;
  expect(moveBox(boxes, a!.id, 1, visible)).toEqual([c, b, a]);
  expect(moveBox(boxes, a!.id, -1, visible)).toEqual(boxes);
});

test('dates cross months and reject impossible days', () => {
  expect(daysBetween('2026-02-27', '2026-03-01')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
  expect(isDate('2026-02-30')).toBe(false);
});
