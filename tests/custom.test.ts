import { expect, test } from 'vitest';
import { FREQUENCIES, parseCustom, toModule, TYPES, type CustomType } from '../src/client/customModules.ts';
import { questionsFor } from '../src/client/checkin/questions.ts';
import { metricsOf, newBox } from '../src/client/dashboard/boxes.ts';
import { buildRegistry } from '../src/shared/module.ts';

const make = (type: CustomType, everyDays = 1) =>
  toModule('custom-1', parseCustom({ title: 'Stretching', type, everyDays, unit: 'min', created: '' })!);

test('every value type makes a valid module with one box', () => {
  for (const type of Object.keys(TYPES) as CustomType[]) {
    const def = make(type);
    buildRegistry([{ folder: 'custom-1', def }]);
    expect(metricsOf(def), type).toHaveLength(1);
    expect(newBox(metricsOf(def)[0]!, def, 'blue').moduleId).toBe('custom-1');
  }
  expect(metricsOf(make('boolean'))[0]!.display).toBe('calendar');
  expect(metricsOf(make('text'))[0]!.display).toBe('list');
});

test('it is asked again once its number of days has passed', () => {
  for (const [every] of FREQUENCIES) {
    const asked = (daysAgo: number) => questionsFor(make('boolean', every), {}, () => undefined, (_, days) => daysAgo <= days).length === 1;
    expect(asked(every), `${every}`).toBe(true);
    if (every > 1) expect(asked(every - 1), `${every}`).toBe(false);
  }
});

test('a damaged stored module is ignored, not fatal', () => {
  for (const bad of [null, undefined, 'x', {}, { title: ' ', type: 'number' }, { title: 'A', type: 'toString' }]) expect(parseCustom(bad)).toBeNull();
  expect(parseCustom({ title: 'A', type: 'number', everyDays: 900 })!.everyDays).toBe(1);
});
