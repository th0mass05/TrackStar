import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'spending',
  name: 'Spending',
  order: 120,
  parts: {
    total: { name: 'Daily spending', package: 'spending', questions: ['total'] },
    purchases: { name: 'Purchases', package: 'spending', questions: ['purchases'], widgets: ['purchases'] },
    categories: { name: 'Spending by category', package: 'spending', widgets: ['categories'] },
  },
  fields: { total: { label: 'Total spent', type: 'number', min: 0, step: 1 } },
  collections: {
    purchases: {
      label: 'Purchases',
      singular: 'purchase',
      sums: { total: 'amount' },
      fields: {
        amount: { label: 'Amount', type: 'number', required: true, min: 0, step: 0.01 },
        category: { label: 'Category', type: 'text', required: true },
      },
    },
  },
  questions: [
    { id: 'total', prompt: 'How much did you spend today?', fields: ['total'] },
    { id: 'purchases', prompt: 'What did you buy?', fields: [], collection: 'purchases' },
  ],
  targets: { total: { label: 'Spending', field: 'total', direction: 'at-most', defaultValue: null } },
  widgets: [
    { kind: 'bar', id: 'total', title: 'Daily spending', field: 'total', target: 'total' },
    { kind: 'custom', id: 'categories', title: 'Spending by category', plain: true },
    { kind: 'custom', id: 'purchases', title: 'Purchases', plain: true },
  ],
});
