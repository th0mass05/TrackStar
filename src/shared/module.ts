/**
 * The module contract. A module is one folder in src/modules whose index.ts
 * default-exports defineModule({...}). Client and server both discover modules
 * by folder, so adding one never means editing a central list.
 *
 * index.ts is loaded by Node as well as the browser: keep it free of JSX.
 */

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
}

export interface QuestionDef<FieldId extends string = string> {
  id: string;
  prompt: string;
  /** Asked together on one step. Empty when the question only links to another flow. */
  fields: FieldId[];
  sameAsYesterday?: boolean;
  /** Defaults to daily. */
  cadence?: 'daily' | 'weekly';
  /** Ask only when the module's options call for it. */
  when?: (options: ModuleOptions) => boolean;
  /** Opens a separate flow, such as logging a workout. */
  linkTo?: string;
}

/** Several records per day, e.g. meals or purchases. */
export interface CollectionDef {
  label: string;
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
  /** Rendered by the component exported as `id` from the module's own widgets.tsx. */
  | { kind: 'custom'; id: string; title: string };

export interface OptionDef {
  label: string;
  type: 'boolean' | 'number' | 'list';
  default: OptionValue;
}

export interface ModuleDef<FieldId extends string = string> {
  /** Must match the folder name. Stored with the data, so never rename it. */
  id: string;
  name: string;
  description: string;
  /** Position in the check-in, settings and dashboard. */
  order: number;
  defaultEnabled: boolean;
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

/** Checks what the types can't, then sorts. Throws so a bad module fails at startup. */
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
      if (widget.kind !== 'custom' && widget.target && !def.targets?.[widget.target]) {
        fail(`widget "${widget.id}" uses unknown target "${widget.target}"`);
      }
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
