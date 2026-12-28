import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'cardio',
  name: 'Cardio',
  order: 75,
  parts: {
    minutes: { name: 'Cardio', package: 'fitness', questions: ['minutes'] },
  },
  fields: {
    minutes: { label: 'Cardio', type: 'number', unit: 'min', min: 0, max: 1440, step: 5, aim: 'total' },
  },
  questions: [
    { id: 'minutes', prompt: 'How long did you do cardio?', fields: ['minutes'] },
  ],
  targets: {
    minutes: { label: 'Cardio', field: 'minutes', direction: 'at-least', defaultValue: null },
  },
  widgets: [
    { kind: 'bar', id: 'minutes', title: 'Cardio', field: 'minutes', target: 'minutes' },
  ],
});
