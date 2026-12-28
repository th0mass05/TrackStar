import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'stress',
  name: 'Stress',
  order: 40,
  parts: {
    stress: { name: 'Stress', questions: ['stress'] },
  },
  fields: { stress: { label: 'Stress', type: 'scale', required: true, min: 1, max: 5 } },
  questions: [{ id: 'stress', prompt: 'How stressed were you?', fields: ['stress'] }],
  widgets: [
    { kind: 'average-card', id: 'stress-average', title: 'Stress', field: 'stress' },
    { kind: 'line', id: 'stress-trend', title: 'Stress', field: 'stress' },
  ],
});
