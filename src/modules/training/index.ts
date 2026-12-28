import { defineModule } from '../../shared/module.ts';

/**
 * Sessions, exercises, sets and the split live in this module's own tables
 * (see supabase/migrations). Strength widgets will come from widgets.tsx.
 */
export default defineModule({
  id: 'training',
  name: 'Training',
  description: 'Gym sessions, strength progress and your training split.',
  order: 70,
  defaultEnabled: true,
  fields: {},
  questions: [{ id: 'session', prompt: 'Did you train today?', fields: [], linkTo: '/workout' }],
  widgets: [],
});
