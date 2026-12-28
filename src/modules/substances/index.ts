import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'substances',
  name: 'Substances',
  order: 112,
  parts: {
    caffeine: { name: 'Caffeine', package: 'substances', questions: ['caffeine'] },
    cigarettes: { name: 'Cigarettes', package: 'substances', questions: ['cigarettes'] },
    vaping: { name: 'Vaping', package: 'substances', questions: ['vaping'] },
    cannabis: { name: 'Cannabis', package: 'substances', questions: ['cannabis'] },
  },
  fields: {
    caffeine: { label: 'Caffeine', type: 'number', unit: 'drinks', min: 0 },
    cigarettes: { label: 'Cigarettes', type: 'number', min: 0 },
    vaping: { label: 'Vaped', type: 'boolean' },
    cannabis: { label: 'Cannabis', type: 'boolean' },
  },
  questions: [
    { id: 'caffeine', prompt: 'How many drinks with caffeine did you have?', fields: ['caffeine'] },
    { id: 'cigarettes', prompt: 'How many cigarettes did you smoke?', fields: ['cigarettes'] },
    { id: 'vaping', prompt: 'Did you vape?', fields: ['vaping'] },
    { id: 'cannabis', prompt: 'Did you use cannabis?', fields: ['cannabis'] },
  ],
  targets: {
    caffeine: { label: 'Caffeine', field: 'caffeine', direction: 'at-most', defaultValue: null },
    cigarettes: { label: 'Cigarettes', field: 'cigarettes', direction: 'at-most', defaultValue: null },
    // For a yes or no, the target is 1 or 0.
    vaping: { label: 'Vaped', field: 'vaping', direction: 'close-to', defaultValue: null },
    cannabis: { label: 'Cannabis', field: 'cannabis', direction: 'close-to', defaultValue: null },
  },
  widgets: [
    { kind: 'bar', id: 'caffeine', title: 'Caffeine', field: 'caffeine', target: 'caffeine' },
    { kind: 'bar', id: 'cigarettes', title: 'Cigarettes', field: 'cigarettes', target: 'cigarettes' },
    { kind: 'calendar', id: 'vaping', title: 'Vaping', field: 'vaping' },
    { kind: 'calendar', id: 'cannabis', title: 'Cannabis', field: 'cannabis' },
  ],
});
