import { expect, test } from 'vitest';
import { sleepHours } from '../src/modules/sleep/index.ts';
import { modules } from '../src/client/registry.ts';
import { buildRegistry, defineModule } from '../src/shared/module.ts';

test('every module in the brief is discovered, in order', () => {
  expect(modules.map((m) => m.id)).toEqual([
    'bodyweight', 'sleep', 'energy-mood', 'stress', 'steps', 'nutrition', 'training', 'cardio',
    'supplements', 'study', 'water', 'alcohol', 'substances', 'spending', 'money', 'body-measurements', 'notes',
  ]);
});

test('a module whose id differs from its folder is rejected', () => {
  const def = defineModule({
    id: 'a', name: 'A', order: 1, parts: {}, fields: {}, questions: [], widgets: [],
  });
  expect(() => buildRegistry([{ folder: 'b', def }])).toThrow('must match the folder name');
});

test('sleep hours cross midnight and stay missing without both times', () => {
  expect(sleepHours({ bedtime: '23:15', wakeTime: '07:00' })).toBe(7.8);
  expect(sleepHours({ bedtime: '00:30', wakeTime: '08:00' })).toBe(7.5);
  expect(sleepHours({ bedtime: '23:15', wakeTime: null })).toBeNull();
});
