import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'notes',
  name: 'Notes',
  order: 140,
  parts: {
    note: { name: 'Notes', questions: ['note'] },
  },
  fields: { note: { label: 'Note', type: 'text' } },
  questions: [{ id: 'note', prompt: 'Anything to note about today?', fields: ['note'] }],
  widgets: [],
});
