import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'stress',
  name: 'Stress',
  description: 'A 1–5 score, where 5 is the most stressed.',
  order: 40,
  defaultEnabled: false,
  fields: { stress: { label: 'Stress', type: 'scale', required: true, min: 1, max: 5 } },
  questions: [{ id: 'stress', prompt: 'How stressed were you?', fields: ['stress'] }],
  widgets: [
    { kind: 'average-card', id: 'stress-average', title: 'Stress', field: 'stress' },
    { kind: 'line', id: 'stress-trend', title: 'Stress', field: 'stress' },
  ],
});
