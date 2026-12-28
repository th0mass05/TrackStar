import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'study',
  name: 'Study',
  description: 'Hours of study or focused work.',
  order: 90,
  defaultEnabled: false,
  fields: { hours: { label: 'Focused hours', type: 'number', unit: 'h', required: true, min: 0, step: 0.5 } },
  questions: [{ id: 'hours', prompt: 'How many hours did you study or do focused work?', fields: ['hours'] }],
  targets: {
    hours: { label: 'Study', field: 'hours', direction: 'at-least', defaultValue: null },
  },
  widgets: [
    { kind: 'average-card', id: 'hours-average', title: 'Study', field: 'hours', target: 'hours' },
    { kind: 'bar', id: 'hours-daily', title: 'Focused hours', field: 'hours', target: 'hours' },
  ],
});
