import { defineModule } from '../../shared/module.ts';

const cm = { type: 'number', unit: 'cm', min: 0, max: 300, step: 0.5, aim: 'latest' } as const;

export default defineModule({
  id: 'body-measurements',
  name: 'Body measurements',
  order: 130,
  parts: {
    measurements: { name: 'Body measurements', package: 'fitness', questions: ['measurements'] },
  },
  fields: {
    waist: { ...cm, label: 'Waist', required: true },
    chest: { ...cm, label: 'Chest' },
    arm: { ...cm, label: 'Arm' },
    thigh: { ...cm, label: 'Thigh' },
  },
  questions: [
    {
      id: 'measurements',
      prompt: 'Time for this week’s measurements',
      fields: ['waist', 'chest', 'arm', 'thigh'],
      everyDays: 7,
    },
  ],
  widgets: [{ kind: 'line', id: 'waist', title: 'Waist', field: 'waist' }],
});
