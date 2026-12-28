import type { FieldValue, ModuleDef, Source } from '../../shared/module.ts';
import { supabase } from '../supabase.ts';

/** One meal, purchase and so on. */
export interface RecordRow {
  id: number;
  date: string;
  module_id: string;
  collection_id: string;
  data: Record<string, FieldValue | undefined>;
  source: Source;
}
export type NewRecord = Omit<RecordRow, 'id'>;

const PAGE = 1000; // Supabase returns at most this many rows per request.

/** Oldest first. */
export async function fetchRecords(from: string, to: string, of?: { module_id: string; collection_id: string }): Promise<RecordRow[]> {
  const rows: RecordRow[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from('records')
      .select('id, date, module_id, collection_id, data, source')
      .gte('date', from)
      .lte('date', to)
      .match(of ?? {})
      .order('date')
      .order('id')
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...(data as RecordRow[]));
    if (data.length < PAGE) return rows;
  }
}

/** Returns the saved record. A null id adds a new one. */
export async function saveRecord(id: number | null, record: NewRecord): Promise<RecordRow> {
  const table = supabase.from('records');
  const { data, error } = await (id === null ? table.insert(record) : table.update(record).eq('id', id))
    .select('id, date, module_id, collection_id, data, source')
    .single();
  if (error) throw error;
  return data as RecordRow;
}

export async function deleteRecord(id: number) {
  const { error } = await supabase.from('records').delete().eq('id', id);
  if (error) throw error;
}

export interface Sum {
  date: string;
  module_id: string;
  field_id: string;
  value: number;
  source: Source;
}

/**
 * Daily totals that follow from records, such as calories from meals. A field
 * that one of the day's records is missing has no total, rather than a low one.
 */
export function sumsOf(records: RecordRow[], modules: ModuleDef[]): Sum[] {
  const sums: Sum[] = [];
  for (const def of modules) {
    for (const [collectionId, { sums: fields }] of Object.entries(def.collections ?? {})) {
      const mine = records.filter((r) => r.module_id === def.id && r.collection_id === collectionId);
      for (const [date, day] of Map.groupBy(mine, (r) => r.date)) {
        for (const [field_id, from] of Object.entries(fields ?? {})) {
          const values = day.map((r) => r.data[from]);
          if (!values.every((v) => typeof v === 'number')) continue;
          sums.push({
            date, module_id: def.id, field_id,
            value: Number(values.reduce((a, b) => a + b, 0).toFixed(2)),
            source: day.some((r) => r.source === 'estimated') ? 'estimated' : 'measured',
          });
        }
      }
    }
  }
  return sums;
}
