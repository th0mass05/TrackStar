import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'supplements',
  name: 'Supplements',
  order: 80,
  parts: {
    taken: { name: 'Supplements', package: 'supplements', questions: ['taken'] },
  },
  fields: { taken: { label: 'Taken', type: 'checklist', required: true, itemsFrom: 'items' } },
  options: { items: { label: 'Supplements', type: 'list', default: [], needs: ['taken'] } },
  questions: [
    {
      id: 'taken',
      prompt: 'Which supplements did you take?',
      fields: ['taken'],
      sameAsYesterday: true,
      when: (o) => Array.isArray(o.items) && o.items.length > 0,
    },
  ],
  widgets: [{ kind: 'checklist', id: 'taken', title: 'Supplements', field: 'taken' }],
});
