import type { FieldDef, ModuleDef } from '../shared/module.ts';
import { today } from '../shared/dates.ts';
import type { Item } from './catalogue.ts';
import { supabase } from './supabase.ts';

/** Keyed "module/target": the value in force on a date. null = removed. */
export type Targets = Map<string, number | null>;

export async function fetchTargets(on: string): Promise<Targets> {
  const { data, error } = await supabase
    .from('targets')
    .select('module_id, target_id, effective_from, value')
    .lte('effective_from', on)
    .order('effective_from');
  if (error) throw error;
  return new Map(data.map((t) => [`${t.module_id as string}/${t.target_id as string}`, t.value as number | null]));
}

/** In force from today. Earlier days keep the target they had. */
export async function saveTargets(changes: Targets) {
  if (changes.size === 0) return;
  const rows = [...changes].map(([key, value]) => {
    const [module_id, target_id] = key.split('/');
    return { module_id, target_id, effective_from: today(), value };
  });
  const { error } = await supabase.from('targets').upsert(rows, { onConflict: 'user_id,module_id,target_id,effective_from' });
  if (error) throw error;
}

/** Target ids match the field they are for, so "module/field" finds both. */
export interface Targetable {
  key: string;
  field: FieldDef;
  target: NonNullable<ModuleDef['targets']>[string];
}

/** What these items ask for that can have a daily goal. */
export function targetable(items: Item[]): Targetable[] {
  return fieldsOf(items).flatMap(({ key, field, def }) => {
    const target = def.targets?.[key.split('/')[1]!];
    return target ? [{ key, field, target }] : [];
  });
}

/** Every field these items ask for, once each. */
export function fieldsOf(items: Item[]): { key: string; field: FieldDef; def: ModuleDef }[] {
  const found = new Map<string, { key: string; field: FieldDef; def: ModuleDef }>();
  for (const { def, partId } of items) {
    for (const id of def.questions.filter((q) => def.parts[partId]!.questions?.includes(q.id)).flatMap((q) => q.fields)) {
      found.set(`${def.id}/${id}`, { key: `${def.id}/${id}`, field: def.fields[id]!, def });
    }
  }
  return [...found.values()];
}
