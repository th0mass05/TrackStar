import { defineModule } from '../../shared/module.ts';

const cm = { type: 'number', unit: 'cm', min: 0, max: 300, step: 0.5 } as const;

export default defineModule({
  id: 'body-measurements',
  name: 'Body measurements',
  description: 'Waist and other tape measurements, once a week.',
  order: 130,
  defaultEnabled: false,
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
      cadence: 'weekly',
    },
  ],
  widgets: [{ kind: 'line', id: 'waist', title: 'Waist', field: 'waist' }],
});
