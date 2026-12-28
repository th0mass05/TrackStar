import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'notes',
  name: 'Notes',
  description: 'Anything worth remembering about the day.',
  order: 140,
  defaultEnabled: true,
  fields: { note: { label: 'Note', type: 'text' } },
  questions: [{ id: 'note', prompt: 'Anything to note about today?', fields: ['note'] }],
  widgets: [],
});
