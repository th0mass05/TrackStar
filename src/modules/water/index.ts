import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'water',
  name: 'Water',
  order: 100,
  parts: {
    litres: { name: 'Water', package: 'nutrition', questions: ['litres'] },
  },
  fields: { litres: { label: 'Water', type: 'number', unit: 'L', required: true, min: 0, step: 0.25 } },
  questions: [{ id: 'litres', prompt: 'How much water did you drink?', fields: ['litres'] }],
  targets: {
    litres: { label: 'Water', field: 'litres', direction: 'at-least', defaultValue: null },
  },
  widgets: [
    { kind: 'average-card', id: 'litres-average', title: 'Water', field: 'litres', target: 'litres' },
    { kind: 'bar', id: 'litres-daily', title: 'Water', field: 'litres', target: 'litres' },
  ],
});
