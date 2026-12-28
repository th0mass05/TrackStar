import { defineModule } from '../../shared/module.ts';

export default defineModule({
  id: 'alcohol',
  name: 'Alcohol',
  order: 110,
  parts: {
    units: { name: 'Alcohol', package: 'substances', questions: ['units'] },
  },
  fields: { units: { label: 'Alcohol', type: 'number', unit: 'units', required: true, min: 0, step: 0.5 } },
  questions: [{ id: 'units', prompt: 'How many units of alcohol did you drink?', fields: ['units'] }],
  targets: {
    units: { label: 'Alcohol', field: 'units', direction: 'at-most', defaultValue: null },
  },
  widgets: [
    { kind: 'average-card', id: 'units-average', title: 'Alcohol', field: 'units', target: 'units' },
    { kind: 'bar', id: 'units-daily', title: 'Alcohol', field: 'units', target: 'units' },
  ],
});
