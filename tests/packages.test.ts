import { expect, test } from 'vitest';
import { activeOptions, catalogueOf, homeOf, rowsFor, SETUP, type Rows } from '../src/client/catalogue.ts';
import { sectionsOf } from '../src/client/checkin/progress.ts';
import { withSums } from '../src/client/dashboard/useDailyValues.ts';
import { DIRECTIONS, isMet, outlook, parseGoal, PRESETS, standing } from '../src/client/goals/goals.ts';
import { sumsOf, type RecordRow } from '../src/client/records/records.ts';
import { modules } from '../src/client/registry.ts';
import { fieldsOf, targetable } from '../src/client/targets.ts';
import { PACKAGES } from '../src/shared/packages.ts';

const setup = (legacy: boolean): Rows => ({ [SETUP]: { enabled: true, options: { legacy } } });
const on = (rows: Rows) => catalogueOf(rows).items.filter((i) => i.on).map((i) => i.key);
const change = (rows: Rows, changes: Record<string, boolean>): Rows => ({ ...rows, ...rowsFor(rows, catalogueOf(rows), new Map(Object.entries(changes))) });

test('a new user starts with nothing, and an older account keeps exactly what it had', () => {
  expect(on(setup(false))).toEqual([]);
  expect(on(setup(true))).toEqual([
    'bodyweight/weight', 'sleep/times', 'sleep/quality', 'energy-mood/energy', 'energy-mood/mood', 'steps/steps',
    'nutrition/calories', 'nutrition/macros', 'training/attendance', 'training/sets', 'training/strength', 'supplements/taken', 'notes/note',
  ]);
  // Rows saved before packages have no list of parts.
  expect(on({ ...setup(true), steps: { enabled: false, options: {} }, study: { enabled: true, options: {} } })).toContain('study/hours');
  expect(on({ ...setup(true), steps: { enabled: false, options: {} } })).not.toContain('steps/steps');
});

test('switching one module leaves its neighbours and options alone', () => {
  const rows: Rows = { ...setup(true), 'energy-mood': { enabled: true, options: { merged: true } } };
  const next = change(rows, { 'sleep/quality': false, 'energy-mood/mood': false });
  expect(on(next)).toEqual(on(rows).filter((k) => k !== 'sleep/quality' && k !== 'energy-mood/mood'));
  expect(next['energy-mood']!.options.merged).toBe(true);
  const def = modules.find((m) => m.id === 'energy-mood')!;
  expect(activeOptions(def, ['energy'], next['energy-mood']).merged).toBe(false);
  expect(change(next, { 'sleep/times': false }).sleep!.enabled).toBe(false);
});

test('every package has modules, and every module has a home', () => {
  const { packages, items } = catalogueOf(setup(false));
  for (const { id } of PACKAGES) expect(packages.find((p) => p.id === id)!.items.length, id).toBeGreaterThan(0);
  expect(new Set(items.map((i) => i.key)).size).toBe(items.length);
  expect(new Set(items.map((i) => i.name)).size).toBe(items.length);
});

test('a package the user made takes its modules out of the ready-made one', () => {
  const rows = { ...setup(false), 'package-1': { enabled: true, options: { package: { title: 'Morning', items: ['sleep/quality', 'gone/x'], created: '1' } } } };
  const { packages } = catalogueOf(rows);
  expect(homeOf('sleep/quality', packages)!.name).toBe('Morning');
  expect(homeOf('sleep/times', packages)!.name).toBe('Sleep');
  expect(homeOf('notes/note', packages)).toBeNull();
  expect(packages.at(-1)!.items).toEqual(['sleep/quality']);
});

test('Today is split by package, and lists never count as left to do', () => {
  const rows = change(setup(false), { 'sleep/quality': true, 'training/attendance': true, 'training/sets': true, 'spending/purchases': true, 'supplements/taken': true, 'notes/note': true });
  const day = { entries: () => ({}), last: () => undefined };
  const sections = sectionsOf(catalogueOf(rows), () => ({ items: [] }), day);
  expect(sections.map((s) => s.name)).toEqual(['Sleep', 'Fitness', 'Supplements', 'Spending', 'Other']);
  expect(sections[1]!.asked.map((a) => a.question.id)).toEqual(['attended']);
  expect(sections[2]!.needsSetup).toEqual([{ name: 'Supplements', packageId: 'supplements' }]);
  expect(sections[3]!.asked[0]!.state).toBe('optional');
});

test('totals come from records, unless one is incomplete or a total was typed', () => {
  const meal = (id: number, data: RecordRow['data']): RecordRow => ({ id, date: '2026-01-01', module_id: 'nutrition', collection_id: 'meals', data, source: 'measured' });
  const sums = sumsOf([meal(1, { item: 'A', kcal: 500, protein: 30 }), meal(2, { item: 'B', kcal: 250.5 })], modules);
  expect(sums.map((s) => [s.field_id, s.value])).toEqual([['kcal', 750.5]]);
  const typed = { date: '2026-01-01', module_id: 'nutrition', field_id: 'kcal', value: 900, source: 'measured' as const };
  expect(withSums([typed], sums)).toEqual([typed]);
  expect(withSums([], sums)[0]).toMatchObject({ value: 750.5, calculated: true });
});

test('ready-made goals point at things that exist', () => {
  const { items } = catalogueOf(setup(false));
  for (const p of PRESETS) {
    const tracked = items.filter((i) => p.items.includes(i.key));
    expect(tracked.length, p.id).toBe(p.items.length);
    expect(targetable(tracked).length, p.id).toBeGreaterThan(0);
    for (const key of Object.keys(p.directions ?? {})) expect(targetable(tracked).map((t) => t.key), p.id).toContain(key);
    if (p.milestone && p.milestone.kind !== 'strength') {
      expect(fieldsOf(tracked).find((f) => f.key === p.milestone!.of)?.field.aim, p.id).toBe(p.milestone.kind);
    }
  }
  // Targets are looked up by their field's id.
  for (const def of modules) for (const [id, t] of Object.entries(def.targets ?? {})) expect(t.field).toBe(id);
});

test('goal progress runs from where it began to the target, up or down', () => {
  const values = [{ date: '2026-01-01', value: 84 }, { date: '2026-01-10', value: 82 }];
  expect(standing('latest', values, '2026-01-05')).toEqual({ start: 84, now: 82 });
  expect(standing('latest', [], '2026-01-05')).toBeNull();
  expect(standing('total', values, '2026-01-05')).toEqual({ start: 0, now: 82 });
  expect(standing('strength', [...values].reverse().map((v, i) => ({ ...v, date: `2026-01-0${i + 1}` })), '2026-01-01')).toEqual({ start: 82, now: 84 });
  expect(outlook({ start: 84, now: 82 }, 80, '2026-01-24', '2026-01-10')).toEqual({ reached: false, done: 0.5, left: 2, perWeek: -1 });
  expect(outlook({ start: 84, now: 85 }, 80, null, '2026-01-10')).toMatchObject({ done: 0, perWeek: null });
  expect(outlook({ start: 80, now: 86 }, 85, null, '2026-01-10')).toMatchObject({ reached: true, done: 1 });
});

test('daily goals are judged by their direction, and damaged goals are ignored', () => {
  expect(isMet('at-least', 9999, 10000)).toBe(false);
  expect(isMet('at-most', 2000, 2400)).toBe(true);
  expect(isMet('close-to', 2700, 2800)).toBe(true);
  expect(isMet('close-to', 1, 0)).toBe(false);
  expect(Object.keys(DIRECTIONS)).toHaveLength(3);
  for (const bad of [null, {}, { title: ' ' }]) expect(parseGoal(bad)).toBeNull();
  expect(parseGoal({ title: 'A', milestones: [{ kind: 'x' }, { kind: 'total', of: 'a/b', target: 5, by: 'soon' }] })!.milestones)
    .toEqual([{ kind: 'total', of: 'a/b', target: 5, by: null }]);
});
