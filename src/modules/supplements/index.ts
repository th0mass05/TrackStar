import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'supplements',
  name: 'Supplements',
  description: 'A daily yes or no for each supplement you take.',
  order: 80,
  defaultEnabled: true,
  fields: { taken: { label: 'Taken', type: 'checklist', required: true, itemsFrom: 'items' } },
  options: { items: { label: 'Supplements', type: 'list', default: [] } },
  questions: [
    {
      id: 'taken',
      prompt: 'Which supplements did you take?',
      fields: ['taken'],
      sameAsYesterday: true,
      when: (o) => Array.isArray(o.items) && o.items.length > 0,
    },
  ],
  widgets: [],
});
