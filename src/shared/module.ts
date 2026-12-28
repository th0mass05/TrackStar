/**
 * The module contract. A module is one folder in src/modules whose index.ts
 * default-exports defineModule({...}). Modules are discovered by folder, so
 * adding one never means editing a central list.
 */
import { PACKAGES, type PackageId } from './packages.ts';

export type Source = 'measured' | 'estimated';

/** Checklist values hold one key per answered item; an absent key is missing. */
export type FieldValue = number | string | boolean | Record<string, boolean>;

/** null = asked and skipped. undefined = never answered. Neither is ever zero. */
export type DayValues = Record<string, FieldValue | null | undefined>;

export type OptionValue = boolean | number | string[];
export type ModuleOptions = Record<string, OptionValue>;

export interface FieldDef {
  label: string;
  type: 'number' | 'scale' | 'time' | 'boolean' | 'text' | 'choice' | 'checklist';
  unit?: string;
  /**
   * In a collection, the record can't be saved without it. For a daily field,
   * the day counts as incomplete without it. Questions can always be skipped.
   */
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  /** Prefills the field from others. Return null if inputs are missing; the user can override it. */
  derive?: (values: DayValues) => FieldValue | null;
  /** For choice and checklist: the module option (type 'list') that holds the items. */
  itemsFrom?: string;
  /** How a goal can aim at it: a level to reach, an amount to add up over time, or either. */
  aim?: 'latest' | 'total' | 'either';
}

export interface QuestionDef<FieldId extends string = string> {
  id: string;
  prompt: string;
  /** Asked together on one step. Empty when the question only links to another flow. */
  fields: FieldId[];
  sameAsYesterday?: boolean;
  /** Asked again this many days after it was last answered. Defaults to 1, daily. At most 30. */
  everyDays?: number;
  /** Ask only once this yes or no field has been answered yes that day. */
  afterYes?: string;
  /** Ask only when the module's options call for it. */
  when?: (options: ModuleOptions) => boolean;
  /** Lists the day's gym sessions, with a link to log one. */
  sessions?: boolean;
  /** Lists the day's records of this collection, with a form to add one. */
  collection?: string;
}

/**
 * What the user sees and switches on or off as one module. It covers some of
 * this folder's questions and custom widgets.
 */
export interface PartDef {
  name: string;
  /** The package it comes in. Without one it is only in the list of all modules. */
  package?: PackageId;
  questions?: string[];
  widgets?: string[];
}

/** Several records per day, e.g. meals or purchases. */
export interface CollectionDef {
  label: string;
  /** What one record is called, e.g. "purchase". */
  singular: string;
  /** Daily field: record field. Until the user types a day's total, it is the sum of its records. */
  sums?: Record<string, string>;
  fields: Record<string, FieldDef>;
}

export interface TargetDef<FieldId extends string = string> {
  label: string;
  field: FieldId;
  direction: 'at-least' | 'at-most' | 'close-to';
  /** null = no target until the user sets one. */
  defaultValue: number | null;
}

export type WidgetDef<FieldId extends string = string> =
  | { kind: 'average-card'; id: string; title: string; field: FieldId; target?: string }
  | {
      kind: 'line' | 'bar';
      id: string;
      title: string;
      field: FieldId;
      target?: string;
      rollingAverageDays?: number;
      showWeeklyRate?: boolean;
    }
  /** A month of yes or no answers, a list of times or text, or a week of ticks. */
  | { kind: 'calendar' | 'list' | 'checklist'; id: string; title: string; field: FieldId }
  /** Drawn by `widgets[id]` from the module's own widgets.tsx. `plain` = has no colour to choose. */
  | { kind: 'custom'; id: string; title: string; plain?: boolean };

export interface OptionDef {
  label: string;
  type: 'boolean' | 'number' | 'list';
  default: OptionValue;
  /** Only offered, and only used, while all of these parts are on. */
  needs?: string[];
}

export interface ModuleDef<FieldId extends string = string> {
  /** Must match the folder name. Stored with the data, so never rename it. */
  id: string;
  name: string;
  /** Position in the check-in, settings and dashboard. */
  order: number;
  parts: Record<string, PartDef>;
  /** One value per day. */
  fields: Record<FieldId, FieldDef>;
  questions: QuestionDef<NoInfer<FieldId>>[];
  widgets: WidgetDef<NoInfer<FieldId>>[];
  collections?: Record<string, CollectionDef>;
  targets?: Record<string, TargetDef<NoInfer<FieldId>>>;
  options?: Record<string, OptionDef>;
}

/** Type-checks that questions, widgets and targets refer to fields that exist. */
export function defineModule<FieldId extends string>(def: ModuleDef<FieldId>): ModuleDef {
  return def as unknown as ModuleDef;
}

/** The module with only these parts: what its other parts ask and draw is left out. */
export function withParts(def: ModuleDef, on: string[]): ModuleDef {
  const parts = Object.entries(def.parts).filter(([id]) => on.includes(id));
  const questions = new Set(parts.flatMap(([, p]) => p.questions ?? []));
  const widgets = new Set(parts.flatMap(([, p]) => p.widgets ?? []));
  return {
    ...def,
    parts: Object.fromEntries(parts),
    questions: def.questions.filter((q) => questions.has(q.id)),
    widgets: def.widgets.filter((w) => w.kind !== 'custom' || widgets.has(w.id)),
  };
}

/** Checks what the types can't, then sorts. Throws so a bad module fails tests and startup. */
export function buildRegistry(entries: { folder: string; def: ModuleDef }[]): ModuleDef[] {
  for (const { folder, def } of entries) {
    const fail = (message: string): never => {
      throw new Error(`Module "${folder}": ${message}`);
    };
    if (def.id !== folder) fail(`id "${def.id}" must match the folder name`);

    for (const list of [def.questions, def.widgets]) {
      const ids = list.map((item) => item.id);
      if (new Set(ids).size !== ids.length) fail('question and widget ids must be unique');
    }
    for (const widget of def.widgets) {
      if ('target' in widget && widget.target && !def.targets?.[widget.target]) {
        fail(`widget "${widget.id}" uses unknown target "${widget.target}"`);
      }
    }
    const parts = Object.values(def.parts);
    const covered = (kind: 'questions' | 'widgets') => new Set(parts.flatMap((p) => p[kind] ?? []));
    const same = (a: Set<string>, b: string[]) => a.size === new Set(b).size && b.every((id) => a.has(id));
    if (!same(covered('questions'), def.questions.map((q) => q.id))) fail('its parts must cover exactly its questions');
    if (!same(covered('widgets'), def.widgets.filter((w) => w.kind === 'custom').map((w) => w.id))) {
      fail('its parts must cover exactly its custom widgets');
    }
    if (parts.some((p) => p.package && !PACKAGES.some((k) => k.id === p.package))) fail('a part names an unknown package');
    for (const q of def.questions) {
      if (q.collection && !def.collections?.[q.collection]) fail(`question "${q.id}" uses unknown collection "${q.collection}"`);
      if (q.afterYes && def.fields[q.afterYes]?.type !== 'boolean') fail(`question "${q.id}" waits for "${q.afterYes}", which isn't a yes or no field`);
    }
    const fieldSets = [def.fields, ...Object.values(def.collections ?? {}).map((c) => c.fields)];
    for (const [id, field] of fieldSets.flatMap((fields) => Object.entries(fields))) {
      const needsItems = field.type === 'choice' || field.type === 'checklist';
      if (needsItems && def.options?.[field.itemsFrom ?? '']?.type !== 'list') {
        fail(`field "${id}" needs itemsFrom to name a list option`);
      }
    }
  }
  return entries.map((e) => e.def).sort((a, b) => a.order - b.order);
}
