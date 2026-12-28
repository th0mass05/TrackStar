import { defineModule, type DayValues } from '../../shared/module.ts';

function minutes(time: DayValues[string]): number | null {
  const match = typeof time === 'string' ? /^(\d{2}):(\d{2})$/.exec(time) : null;
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Hours from bedtime to wake time, crossing midnight if needed. */
export function sleepHours(values: DayValues): number | null {
  const bed = minutes(values.bedtime);
  const wake = minutes(values.wakeTime);
  if (bed === null || wake === null || bed === wake) return null;
  return Math.round(((wake - bed + 1440) % 1440) / 6) / 10;
}

/** A night is stored on the date you woke up. */
export default defineModule({
  id: 'sleep',
  name: 'Sleep',
  order: 20,
  parts: {
    times: { name: 'Sleep time and wake-up time', package: 'sleep', questions: ['times'] },
    quality: { name: 'Sleep quality', package: 'sleep', questions: ['quality'] },
    morningEnergy: { name: 'Morning energy', package: 'sleep', questions: ['morningEnergy'] },
    morningMood: { name: 'Morning mood', package: 'sleep', questions: ['morningMood'] },
    wakings: { name: 'Times woken up', package: 'sleep', questions: ['wakings'] },
    naps: { name: 'Naps', package: 'sleep', questions: ['naps'] },
  },
  fields: {
    bedtime: { label: 'Bedtime', type: 'time' },
    wakeTime: { label: 'Wake time', type: 'time' },
    hours: { label: 'Hours slept', type: 'number', unit: 'h', required: true, min: 0, max: 24, step: 0.1, derive: sleepHours },
    quality: { label: 'Sleep quality', type: 'scale', min: 1, max: 5 },
    morningEnergy: { label: 'Morning energy', type: 'scale', min: 1, max: 5 },
    morningMood: { label: 'Morning mood', type: 'scale', min: 1, max: 5 },
    wakings: { label: 'Times woken up', type: 'number', min: 0, max: 50 },
    naps: { label: 'Naps', type: 'number', unit: 'min', min: 0, max: 1440, step: 5 },
  },
  questions: [
    {
      id: 'times',
      prompt: 'When did you sleep last night?',
      fields: ['bedtime', 'wakeTime', 'hours'],
      sameAsYesterday: true,
    },
    { id: 'quality', prompt: 'How well did you sleep?', fields: ['quality'] },
    { id: 'morningEnergy', prompt: 'How was your energy this morning?', fields: ['morningEnergy'] },
    { id: 'morningMood', prompt: 'How was your mood this morning?', fields: ['morningMood'] },
    { id: 'wakings', prompt: 'How many times did you wake up?', fields: ['wakings'] },
    { id: 'naps', prompt: 'How long did you nap?', fields: ['naps'] },
  ],
  targets: {
    hours: { label: 'Sleep', field: 'hours', direction: 'at-least', defaultValue: null },
  },
  widgets: [
    { kind: 'average-card', id: 'sleep-average', title: 'Sleep', field: 'hours', target: 'hours' },
    { kind: 'bar', id: 'sleep-hours', title: 'Hours slept', field: 'hours', target: 'hours' },
    { kind: 'line', id: 'sleep-quality', title: 'Sleep quality', field: 'quality' },
    { kind: 'line', id: 'morning-energy', title: 'Morning energy', field: 'morningEnergy' },
    { kind: 'line', id: 'morning-mood', title: 'Morning mood', field: 'morningMood' },
    { kind: 'bar', id: 'wakings', title: 'Times woken up', field: 'wakings' },
    { kind: 'bar', id: 'naps', title: 'Naps', field: 'naps' },
  ],
});
