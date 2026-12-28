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
  description: 'Bedtime, wake time, hours and quality.',
  order: 20,
  defaultEnabled: true,
  fields: {
    bedtime: { label: 'Bedtime', type: 'time' },
    wakeTime: { label: 'Wake time', type: 'time' },
    hours: { label: 'Hours slept', type: 'number', unit: 'h', required: true, min: 0, max: 24, step: 0.1, derive: sleepHours },
    quality: { label: 'Quality', type: 'scale', min: 1, max: 5 },
  },
  questions: [
    {
      id: 'times',
      prompt: 'When did you sleep last night?',
      fields: ['bedtime', 'wakeTime', 'hours'],
      sameAsYesterday: true,
    },
    { id: 'quality', prompt: 'How well did you sleep?', fields: ['quality'] },
  ],
  targets: {
    hours: { label: 'Sleep', field: 'hours', direction: 'at-least', defaultValue: null },
  },
  widgets: [
    { kind: 'average-card', id: 'sleep-average', title: 'Sleep', field: 'hours', target: 'hours' },
    { kind: 'bar', id: 'sleep-hours', title: 'Hours slept', field: 'hours', target: 'hours' },
    { kind: 'line', id: 'sleep-quality', title: 'Sleep quality', field: 'quality' },
  ],
});
