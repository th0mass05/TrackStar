import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'nutrition',
  name: 'Nutrition',
  order: 60,
  parts: {
    calories: { name: 'Daily calories', package: 'nutrition', questions: ['calories', 'buffer'] },
    macros: { name: 'Macros', package: 'nutrition', questions: ['macros'] },
    meals: { name: 'Logged meals', package: 'nutrition', questions: ['meals'], widgets: ['meals'] },
    micronutrients: { name: 'Micronutrient goals', package: 'nutrition', questions: ['micronutrients'] },
  },
  fields: {
    kcal: { label: 'Calories', type: 'number', unit: 'kcal', required: true, min: 0, step: 50 },
    protein: { label: 'Protein', type: 'number', unit: 'g', required: true, min: 0, step: 5 },
    carbs: { label: 'Carbs', type: 'number', unit: 'g', min: 0, step: 5 },
    fat: { label: 'Fat', type: 'number', unit: 'g', min: 0, step: 5 },
    micronutrients: { label: 'Micronutrient goals', type: 'checklist', itemsFrom: 'micronutrients' },
    // Stores the amount, not a yes/no, so changing the default leaves past days alone.
    buffer: { label: 'Buffer for oil and portions', type: 'number', unit: 'kcal', min: 0, step: 50 },
  },
  collections: {
    meals: {
      label: 'Meals',
      singular: 'meal',
      sums: { kcal: 'kcal', protein: 'protein', carbs: 'carbs', fat: 'fat' },
      fields: {
        item: { label: 'Food', type: 'text', required: true },
        meal: { label: 'Meal', type: 'text' },
        kcal: { label: 'Calories', type: 'number', unit: 'kcal', required: true, min: 0 },
        protein: { label: 'Protein', type: 'number', unit: 'g', min: 0 },
        carbs: { label: 'Carbs', type: 'number', unit: 'g', min: 0 },
        fat: { label: 'Fat', type: 'number', unit: 'g', min: 0 },
      },
    },
  },
  options: {
    micronutrients: { label: 'Micronutrient goals', type: 'list', default: [], needs: ['micronutrients'] },
    useBuffer: { label: 'Offer a calorie buffer', type: 'boolean', default: false },
    bufferKcal: { label: 'Buffer amount (kcal)', type: 'number', default: 0 },
  },
  questions: [
    {
      id: 'meals',
      prompt: 'What did you eat today?',
      fields: [],
      collection: 'meals',
    },
    { id: 'calories', prompt: 'How many calories did you eat?', fields: ['kcal'], sameAsYesterday: true },
    { id: 'macros', prompt: 'How much protein, carbs and fat did you eat?', fields: ['protein', 'carbs', 'fat'], sameAsYesterday: true },
    {
      id: 'micronutrients',
      prompt: 'Which micronutrient goals did you hit?',
      fields: ['micronutrients'],
      when: (o) => Array.isArray(o.micronutrients) && o.micronutrients.length > 0,
    },
    { id: 'buffer', prompt: 'Add your calorie buffer?', fields: ['buffer'], when: (o) => o.useBuffer === true },
  ],
  targets: {
    kcal: { label: 'Calories', field: 'kcal', direction: 'close-to', defaultValue: null },
    protein: { label: 'Protein', field: 'protein', direction: 'at-least', defaultValue: null },
    carbs: { label: 'Carbs', field: 'carbs', direction: 'close-to', defaultValue: null },
    fat: { label: 'Fat', field: 'fat', direction: 'close-to', defaultValue: null },
  },
  widgets: [
    { kind: 'average-card', id: 'kcal-average', title: 'Calories', field: 'kcal', target: 'kcal' },
    { kind: 'average-card', id: 'protein-average', title: 'Protein', field: 'protein', target: 'protein' },
    { kind: 'bar', id: 'kcal-daily', title: 'Daily calories', field: 'kcal', target: 'kcal' },
    { kind: 'bar', id: 'protein-daily', title: 'Daily protein', field: 'protein', target: 'protein' },
    { kind: 'checklist', id: 'micronutrients', title: 'Micronutrient goals', field: 'micronutrients' },
    { kind: 'custom', id: 'meals', title: 'Logged meals', plain: true },
  ],
});
