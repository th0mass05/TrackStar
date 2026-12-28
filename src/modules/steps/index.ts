import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'steps',
  name: 'Steps',
  order: 50,
  parts: {
    steps: { name: 'Daily steps', package: 'fitness', questions: ['steps'] },
  },
  fields: { steps: { label: 'Steps', type: 'number', unit: 'steps', required: true, min: 0, step: 500, aim: 'total' } },
  questions: [{ id: 'steps', prompt: 'How many steps did you take?', fields: ['steps'] }],
  targets: {
    steps: { label: 'Steps', field: 'steps', direction: 'at-least', defaultValue: 10000 },
  },
  widgets: [
    { kind: 'average-card', id: 'steps-average', title: 'Steps', field: 'steps', target: 'steps' },
    { kind: 'bar', id: 'steps-daily', title: 'Daily steps', field: 'steps', target: 'steps' },
  ],
});
