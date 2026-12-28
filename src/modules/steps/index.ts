import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'steps',
  name: 'Steps',
  description: 'Daily step count against a target.',
  order: 50,
  defaultEnabled: true,
  fields: { steps: { label: 'Steps', type: 'number', unit: 'steps', required: true, min: 0, step: 500 } },
  questions: [{ id: 'steps', prompt: 'How many steps did you take?', fields: ['steps'] }],
  targets: {
    steps: { label: 'Steps', field: 'steps', direction: 'at-least', defaultValue: 10000 },
  },
  widgets: [
    { kind: 'average-card', id: 'steps-average', title: 'Steps', field: 'steps', target: 'steps' },
    { kind: 'bar', id: 'steps-daily', title: 'Daily steps', field: 'steps', target: 'steps' },
  ],
});
