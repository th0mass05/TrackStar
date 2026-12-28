import { expect, test } from 'vitest';
import { COLOURS, customsOf, fromSaved, moveBox, parseBoxes, toSaved } from '../src/client/dashboard/boxes.ts';
import { histogram, niceTicks, rollingAverage, segments, weeklyRate, type Day } from '../src/client/dashboard/series.ts';
import { widgetComponent } from '../src/client/dashboard/widgets.ts';
import { catalogueOf, SETUP } from '../src/client/catalogue.ts';
import { modules } from '../src/client/registry.ts';
import { withParts } from '../src/shared/module.ts';
import { addDays, daysBetween, isDate } from '../src/shared/dates.ts';

const none = () => undefined;
const defaultBoxes = () => fromSaved(null, modules, none).boxes;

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
  const boxes = defaultBoxes();
  expect(boxes.slice(0, 5).map((b) => b.fieldId)).toEqual(['weight', 'hours', 'quality', 'morningEnergy', 'morningMood']);
  expect(boxes.filter((b) => b.moduleId === 'training').map((b) => b.fieldId)).toEqual(['energy', 'attendance', 'strength', 'sets']);
  expect(new Set(boxes.map((b) => `${b.moduleId}/${b.fieldId}`)).size).toBe(boxes.length);
  expect(parseBoxes(JSON.parse(JSON.stringify(boxes)))).toEqual(boxes);
});

test('unknown saved settings fall back instead of breaking the page', () => {
  const [box] = parseBoxes([{ id: 'a', moduleId: 'steps', fieldId: 'steps', chart: 'pie', colour: 'beige' }, null, {}]);
  expect(box).toMatchObject({ chart: 'line', colour: COLOURS[0], wide: false });
  expect(parseBoxes('nonsense')).toEqual([]);
});

test('moving a box skips hidden ones', () => {
  const boxes = defaultBoxes().slice(0, 3);
  const [a, b, c] = boxes;
  const visible = (box: { id: string }) => box.id !== b!.id;
  expect(moveBox(boxes, a!.id, 1, visible)).toEqual([c, b, a]);
  expect(moveBox(boxes, a!.id, -1, visible)).toEqual(boxes);
});

test('dates cross months and reject impossible days', () => {
  expect(daysBetween('2026-02-27', '2026-03-01')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01']);
  expect(isDate('2026-02-30')).toBe(false);
});

test('an older layout gains the gym boxes once, and removed boxes stay removed', () => {
  // What the app stored before packages: no version, and only the gym boxes noted, if anything.
  const enabled = catalogueOf({ [SETUP]: { enabled: true, options: { legacy: true } } }).enabled;
  const start = fromSaved(null, enabled, none).boxes;
  const old = start.filter((b) => b.moduleId !== 'training' && b.fieldId !== 'protein').map((b) => ({ ...b, colour: 'pink' as const }));
  const loaded = fromSaved(old, enabled, none);
  expect(loaded.boxes.filter((b) => b.moduleId !== 'training')).toEqual(old);
  expect(loaded.boxes.filter((b) => b.moduleId === 'training').map((b) => b.fieldId)).toEqual(['attendance', 'strength', 'sets']);

  const removed = { ...loaded, boxes: loaded.boxes.filter((b) => b.fieldId !== 'sets') };
  expect(fromSaved(toSaved(removed), enabled, none)).toEqual(removed);
  const picked = { ...loaded, boxes: loaded.boxes.map((b) => (b.fieldId === 'strength' ? { ...b, exerciseId: 7 } : b)) };
  expect(fromSaved(toSaved(picked), enabled, none)).toEqual(picked);
});

test('switching something on adds its box', () => {
  const layout = fromSaved(null, [], none);
  expect(layout.boxes).toEqual([]);
  const naps = withParts(modules.find((m) => m.id === 'sleep')!, ['naps']);
  expect(fromSaved(toSaved(layout), [naps], none).boxes.map((b) => b.fieldId)).toEqual(['naps']);
});

test('every custom widget has a component', () => {
  for (const c of modules.flatMap(customsOf)) expect(widgetComponent(c.moduleId, c.widget.id), c.key).toBeDefined();
});
