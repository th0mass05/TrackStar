import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'spending',
  name: 'Spending',
  description: 'What you spent, by category.',
  order: 120,
  defaultEnabled: false,
  fields: {},
  collections: {
    purchases: {
      label: 'Purchases',
      fields: {
        amount: { label: 'Amount', type: 'number', required: true, min: 0, step: 0.01 },
        category: { label: 'Category', type: 'choice', required: true, itemsFrom: 'categories' },
      },
    },
  },
  options: { categories: { label: 'Categories', type: 'list', default: [] } },
  questions: [{ id: 'purchases', prompt: 'Did you spend anything today?', fields: [], linkTo: '/spending' }],
  widgets: [],
});
