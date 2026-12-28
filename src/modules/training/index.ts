import { defineModule } from '../../shared/module.ts';

/**
 * Sessions, exercises, sets and the split live in this module's own tables
 * (see supabase/migrations). Its dashboard boxes are in widgets.tsx.
 */
export default defineModule({
  id: 'training',
  name: 'Training',
  order: 70,
  parts: {
    attendance: { name: 'Gym attendance', package: 'fitness', questions: ['attended'], widgets: ['attendance'] },
    sets: { name: 'Logged sets', package: 'fitness', questions: ['sets'], widgets: ['sets'] },
    strength: { name: 'Strength progress', package: 'fitness', widgets: ['strength'] },
    energy: { name: 'Energy at the gym', package: 'fitness', questions: ['energy'] },
  },
  fields: {
    // A logged session counts as a yes without this being answered.
    attended: { label: 'Went to the gym', type: 'boolean' },
    energy: { label: 'Energy at the gym', type: 'scale', min: 1, max: 5 },
  },
  questions: [
    { id: 'attended', prompt: 'Did you go to the gym?', fields: ['attended'] },
    { id: 'sets', prompt: 'What did you lift?', fields: [], sessions: true, afterYes: 'attended' },
    { id: 'energy', prompt: 'How was your energy at the gym?', fields: ['energy'], afterYes: 'attended' },
  ],
  widgets: [
    { kind: 'custom', id: 'attendance', title: 'Gym attendance' },
    { kind: 'custom', id: 'strength', title: 'Strength progress' },
    { kind: 'custom', id: 'sets', title: 'Logged sets', plain: true },
    { kind: 'line', id: 'energy', title: 'Energy at the gym', field: 'energy' },
  ],
});
