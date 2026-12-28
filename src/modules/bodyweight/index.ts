import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'bodyweight',
  name: 'Bodyweight',
  description: 'Morning weight, with its trend and weekly rate of change.',
  order: 10,
  defaultEnabled: true,
  fields: {
    weight: { label: 'Morning weight', type: 'number', unit: 'kg', required: true, min: 20, max: 300, step: 0.1 },
  },
  questions: [{ id: 'weight', prompt: 'What did you weigh this morning?', fields: ['weight'] }],
  widgets: [
    { kind: 'average-card', id: 'weight-average', title: 'Weight', field: 'weight' },
    {
      kind: 'line',
      id: 'weight-trend',
      title: 'Weight trend',
      field: 'weight',
      rollingAverageDays: 7,
      showWeeklyRate: true,
    },
  ],
});
