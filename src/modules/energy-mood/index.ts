import { defineModule } from '../../shared/module.ts';

/** Merging changes which question is asked; scores already logged stay as they are. */
export default defineModule({
  id: 'energy-mood',
  name: 'Energy & mood',
  description: 'Two 1–5 scores, or one combined score.',
  order: 30,
  defaultEnabled: true,
  fields: {
    energy: { label: 'Energy', type: 'scale', min: 1, max: 5 },
    mood: { label: 'Mood', type: 'scale', min: 1, max: 5 },
    combined: { label: 'Energy & mood', type: 'scale', min: 1, max: 5 },
  },
  options: {
    merged: { label: 'Use one combined score', type: 'boolean', default: false },
  },
  questions: [
    { id: 'separate', prompt: 'How were your energy and mood?', fields: ['energy', 'mood'], when: (o) => !o.merged },
    { id: 'merged', prompt: 'How did you feel overall?', fields: ['combined'], when: (o) => o.merged === true },
  ],
  widgets: [
    { kind: 'line', id: 'energy', title: 'Energy', field: 'energy' },
    { kind: 'line', id: 'mood', title: 'Mood', field: 'mood' },
    { kind: 'line', id: 'combined', title: 'Energy & mood', field: 'combined' },
  ],
});
