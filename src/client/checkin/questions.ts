import type { FieldDef, FieldValue, ModuleDef, ModuleOptions, QuestionDef, Source } from '../../shared/module.ts';

/** value null = skipped. A field with no entry has never been answered. */
export interface Entry {
  value: FieldValue | null;
  source: Source;
}

/** One question's answers so far, by field id. */
export type Entries = Record<string, Entry | undefined>;

/** undefined clears the field, as if it had never been answered. */
export type Patch = Record<string, FieldValue | undefined>;

/** optional = a list to add to if there's anything to add, so it never counts as left. */
export type QuestionState = 'answered' | 'skipped' | 'unanswered' | 'optional';

/** Items of a checklist or choice, from the module option that lists them. */
export function itemsOf(field: FieldDef, options: ModuleOptions): string[] {
  const items = options[field.itemsFrom ?? ''];
  return Array.isArray(items) ? items : [];
}

/**
 * Questions this day should ask. One asked every few days is left out while
 * `loggedWithin` finds a value for one of its fields in the days before. One
 * that waits for a yes is left out until then, if that yes or no is asked at all.
 */
export function questionsFor(
  def: ModuleDef,
  options: ModuleOptions,
  valueOf: (fieldId: string) => FieldValue | null | undefined,
  loggedWithin: (fieldId: string, days: number) => boolean,
): QuestionDef[] {
  return def.questions.filter(
    (q) =>
      (q.when?.(options) ?? true) &&
      (!q.afterYes || valueOf(q.afterYes) === true || !def.questions.some((other) => other.fields.includes(q.afterYes!))) &&
      (q.fields.length === 0 || q.fields.some((id) => valueOf(id) !== undefined) || !q.fields.some((id) => loggedWithin(id, (q.everyDays ?? 1) - 1))),
  );
}

/** Only required fields count, or every field if none are required. A half-ticked checklist isn't answered. */
export function questionState(q: QuestionDef, def: ModuleDef, options: ModuleOptions, entries: Entries): QuestionState {
  if (q.fields.length === 0) return 'optional';
  const required = q.fields.filter((id) => def.fields[id]!.required);
  const needed = required.length > 0 ? required : q.fields;
  let answered = false;
  for (const id of needed) {
    const entry = entries[id];
    if (!entry) return 'unanswered';
    if (entry.value === null) continue;
    answered = true;
    if (def.fields[id]!.type === 'checklist') {
      const ticks = entry.value as Record<string, boolean>;
      if (itemsOf(def.fields[id]!, options).some((item) => ticks[item] === undefined)) return 'unanswered';
    }
  }
  return answered ? 'answered' : 'skipped';
}

function plain(entries: Entries): Record<string, FieldValue | null | undefined> {
  return Object.fromEntries(Object.entries(entries).map(([id, entry]) => [id, entry?.value]));
}

/** Adds calculated fields to a change, leaving alone any the user has typed over. */
export function withDerived(def: ModuleDef, entries: Entries, patch: Patch): Patch {
  const before = plain(entries);
  const after = { ...before, ...patch };
  const result = { ...patch };
  for (const [id, field] of Object.entries(def.fields)) {
    if (!field.derive || id in patch) continue;
    const current = before[id] ?? null;
    if (current !== null && current !== field.derive(before)) continue;
    const next = field.derive(after);
    if (next !== current) result[id] = next ?? undefined;
  }
  return result;
}

function decimals(n: number): number {
  return String(n).split('.')[1]?.length ?? 0;
}

/** The first press on a blank field brings back the last value; without one it counts from zero. */
export function stepValue(field: FieldDef, value: number | undefined, last: number | undefined, by: -1 | 1): number {
  const step = field.step ?? 1;
  if (value === undefined && last !== undefined) return last;
  const from = value ?? 0;
  const next = Number((from + by * step).toFixed(Math.max(decimals(from), decimals(step))));
  return Math.min(field.max ?? Infinity, Math.max(field.min ?? -Infinity, next));
}

/** Accepts a decimal comma. Returns null if it isn't a number the field allows. */
export function parseNumber(field: FieldDef, text: string): number | null {
  const n = /^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(text.trim()) ? Number(text.trim().replace(',', '.')) : NaN;
  return Number.isNaN(n) || n < (field.min ?? -Infinity) || n > (field.max ?? Infinity) ? null : n;
}

export function rangeHint({ min, max }: FieldDef): string {
  if (min !== undefined && max !== undefined) return `Type a number from ${min} to ${max}.`;
  return min !== undefined ? `Type a number, ${min} or more.` : 'Type a number.';
}
