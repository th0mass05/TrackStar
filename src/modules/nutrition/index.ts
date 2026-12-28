import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'nutrition',
  name: 'Nutrition',
  description: 'Daily calories and macros, with an optional meal log.',
  order: 60,
  defaultEnabled: true,
  fields: {
    kcal: { label: 'Calories', type: 'number', unit: 'kcal', required: true, min: 0, step: 50 },
    protein: { label: 'Protein', type: 'number', unit: 'g', min: 0, step: 5 },
    carbs: { label: 'Carbs', type: 'number', unit: 'g', min: 0, step: 5 },
    fat: { label: 'Fat', type: 'number', unit: 'g', min: 0, step: 5 },
    // Stores the amount, not a yes/no, so changing the default leaves past days alone.
    buffer: { label: 'Buffer for oil and portions', type: 'number', unit: 'kcal', min: 0, step: 50 },
  },
  collections: {
    meals: {
      label: 'Meals',
      fields: {
        meal: { label: 'Meal', type: 'text' },
        item: { label: 'Item', type: 'text', required: true },
        kcal: { label: 'Calories', type: 'number', unit: 'kcal', required: true, min: 0 },
        protein: { label: 'Protein', type: 'number', unit: 'g', min: 0 },
        carbs: { label: 'Carbs', type: 'number', unit: 'g', min: 0 },
        fat: { label: 'Fat', type: 'number', unit: 'g', min: 0 },
      },
    },
  },
  options: {
    mealLog: { label: 'Log individual meals', type: 'boolean', default: false },
    useBuffer: { label: 'Offer a calorie buffer', type: 'boolean', default: false },
    bufferKcal: { label: 'Buffer amount (kcal)', type: 'number', default: 0 },
  },
  questions: [
    {
      id: 'totals',
      prompt: 'What did you eat today?',
      fields: ['kcal', 'protein', 'carbs', 'fat'],
      sameAsYesterday: true,
    },
    { id: 'buffer', prompt: 'Add your calorie buffer?', fields: ['buffer'], when: (o) => o.useBuffer === true },
  ],
  targets: {
    kcal: { label: 'Calories', field: 'kcal', direction: 'close-to', defaultValue: null },
    protein: { label: 'Protein', field: 'protein', direction: 'at-least', defaultValue: null },
  },
  widgets: [
    { kind: 'average-card', id: 'kcal-average', title: 'Calories', field: 'kcal', target: 'kcal' },
    { kind: 'average-card', id: 'protein-average', title: 'Protein', field: 'protein', target: 'protein' },
    { kind: 'bar', id: 'kcal-daily', title: 'Daily calories', field: 'kcal', target: 'kcal' },
    { kind: 'bar', id: 'protein-daily', title: 'Daily protein', field: 'protein', target: 'protein' },
  ],
});
