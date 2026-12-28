import type { FieldDef, ModuleDef, WidgetDef } from '../shared/module.ts';

/** What the user chose when adding a module. Stored in its module_settings row, under options.custom. */
export interface CustomModule {
  title: string;
  type: CustomType;
  everyDays: number;
  unit: string;
  created: string;
}

export const TYPES = {
  number: 'Number',
  boolean: 'Yes or no',
  scale: '1 to 5',
  time: 'Time',
  text: 'Text',
} as const;
export type CustomType = keyof typeof TYPES;

/** Up to 30: Today only loads the last month to work out what is due. */
export const FREQUENCIES: [days: number, label: string][] = [
  [1, 'Every day'], [2, 'Every 2 days'], [3, 'Every 3 days'], [4, 'Every 4 days'], [5, 'Every 5 days'],
  [6, 'Every 6 days'], [7, 'Every week'], [14, 'Every 2 weeks'], [30, 'Every 30 days'],
];

const WIDGETS: Record<CustomType, 'bar' | 'line' | 'calendar' | 'list'> = {
  number: 'bar', scale: 'line', boolean: 'calendar', time: 'list', text: 'list',
};

export const isCustom = (moduleId: string) => moduleId.startsWith('custom-');

/** Reads a stored module, or null if this version can't use it. */
export function parseCustom(raw: unknown): CustomModule | null {
  const c = raw as Partial<CustomModule> | null | undefined;
  if (typeof c?.title !== 'string' || !c.title.trim() || typeof c.type !== 'string' || !Object.hasOwn(TYPES, c.type)) return null;
  const days = Number(c.everyDays);
  return {
    title: c.title,
    type: c.type,
    everyDays: Number.isInteger(days) && days >= 1 && days <= 30 ? days : 1,
    unit: typeof c.unit === 'string' ? c.unit : '',
    created: typeof c.created === 'string' ? c.created : '',
  };
}

/** Turns it into an ordinary module, so every page treats it like the built-in ones. */
export function toModule(id: string, { title, type, everyDays, unit }: CustomModule): ModuleDef {
  const field: FieldDef = {
    label: title,
    type,
    ...(type === 'number' && { unit: unit || undefined, min: 0, aim: 'either' as const }),
    ...(type === 'scale' && { min: 1, max: 5 }),
  };
  return {
    id,
    name: title,
    order: 135, // After the built-in modules, before Notes.
    parts: { value: { name: title, questions: ['value'] } },
    fields: { value: field },
    questions: [{ id: 'value', prompt: title, fields: ['value'], everyDays }],
    // For a yes or no, the target is 1 or 0.
    ...(type !== 'time' && type !== 'text' && {
      targets: { value: { label: title, field: 'value', direction: type === 'boolean' ? 'close-to' as const : 'at-least' as const, defaultValue: null } },
    }),
    widgets: [{ kind: WIDGETS[type], id: 'value', title, field: 'value', ...((type === 'number' || type === 'scale') && { target: 'value' }) } as WidgetDef],
  };
}
