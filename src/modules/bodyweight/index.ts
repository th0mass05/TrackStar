import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'bodyweight',
  name: 'Bodyweight',
  order: 10,
  parts: {
    weight: { name: 'Weight', package: 'fitness', questions: ['weight'] },
  },
  fields: {
    weight: { label: 'Morning weight', type: 'number', unit: 'kg', required: true, min: 20, max: 300, step: 0.1, aim: 'latest' },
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
