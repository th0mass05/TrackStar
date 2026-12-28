import { defineModule } from '../../shared/module.ts';

/** Merging changes which question is asked; scores already logged stay as they are. */
export default defineModule({
  id: 'energy-mood',
  name: 'Energy & mood',
  order: 30,
  parts: {
    energy: { name: 'Daily energy', questions: ['energy', 'merged'] },
    mood: { name: 'Daily mood', questions: ['mood', 'merged'] },
  },
  fields: {
    energy: { label: 'Energy', type: 'scale', min: 1, max: 5 },
    mood: { label: 'Mood', type: 'scale', min: 1, max: 5 },
    combined: { label: 'Energy & mood', type: 'scale', min: 1, max: 5 },
  },
  options: {
    merged: { label: 'Use one combined score', type: 'boolean', default: false, needs: ['energy', 'mood'] },
  },
  questions: [
    { id: 'energy', prompt: 'How was your energy?', fields: ['energy'], when: (o) => !o.merged },
    { id: 'mood', prompt: 'How was your mood?', fields: ['mood'], when: (o) => !o.merged },
    { id: 'merged', prompt: 'How did you feel overall?', fields: ['combined'], when: (o) => o.merged === true },
  ],
  widgets: [
    { kind: 'line', id: 'energy', title: 'Energy', field: 'energy' },
    { kind: 'line', id: 'mood', title: 'Mood', field: 'mood' },
    { kind: 'line', id: 'combined', title: 'Energy & mood', field: 'combined' },
  ],
});
