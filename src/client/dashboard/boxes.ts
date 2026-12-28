import type { FieldDef, ModuleDef, ModuleOptions, WidgetDef } from '../../shared/module.ts';
import { modules } from '../registry.ts';

export const CHARTS = {
  line: 'Line',
  dots: 'Dots',
  bars: 'Bars',
  histogram: 'Histogram',
  number: 'Number only',
} as const;
export type ChartKind = keyof typeof CHARTS;

/** Hex values are in dashboard.css as --series-*. The order was checked for colour-blind readers. */
export const COLOURS = ['blue', 'orange', 'teal', 'yellow', 'pink', 'green', 'violet', 'red', 'mono'] as const;
export type Colour = (typeof COLOURS)[number];

/** One dashboard box, as saved. */
export interface Box {
  id: string;
  moduleId: string;
  /** A field, or the id of one of the module's custom widgets. */
  fieldId: string;
  /** Blank = the metric's or widget's own name. */
  title: string;
  chart: ChartKind;
  colour: Colour;
  wide: boolean;
  average: boolean;
  /** Strength boxes only: the exercise shown. */
  exerciseId?: number;
}

/** Something a box can show from the daily values. */
export interface Metric {
  moduleId: string;
  moduleName: string;
  fieldId: string;
  title: string;
  field: FieldDef;
  /** Numbers and scores are charted; the rest are shown as they are. */
  display: 'chart' | 'calendar' | 'list' | 'checklist';
  /** How often it is asked. */
  everyDays: number;
  showRate: boolean;
  target?: { id: string; defaultValue: number | null };
}

type PlotWidget = Extract<WidgetDef, { kind: 'line' | 'bar' }>;

function plotWidget(def: ModuleDef, fieldId: string): PlotWidget | undefined {
  return def.widgets.find((w): w is PlotWidget => (w.kind === 'line' || w.kind === 'bar') && w.field === fieldId);
}

/** `current` adds metrics that the user's own options ask for; ones asked by default stay, as they may have history. */
export function metricsOf(def: ModuleDef, current?: ModuleOptions): Metric[] {
  const defaults: ModuleOptions = Object.fromEntries(
    Object.entries(def.options ?? {}).map(([id, option]) => [id, option.default]),
  );
  return Object.entries(def.fields).flatMap(([fieldId, field]) => {
    const question = def.questions.find(
      (q) => q.fields.includes(fieldId) && (!q.when || q.when(defaults) || (current && q.when(current))),
    );
    const shown = def.widgets.find((w) => (w.kind === 'calendar' || w.kind === 'list' || w.kind === 'checklist') && w.field === fieldId);
    if (!question || (!shown && field.type !== 'number' && field.type !== 'scale')) return [];
    const widget = plotWidget(def, fieldId);
    const target = Object.entries(def.targets ?? {}).find(([, t]) => t.field === fieldId);
    return {
      moduleId: def.id,
      moduleName: def.name,
      fieldId,
      title: widget?.title ?? shown?.title ?? field.label,
      field,
      display: (shown?.kind ?? 'chart') as Metric['display'],
      everyDays: question.everyDays ?? 1,
      showRate: widget?.showWeeklyRate ?? false,
      target: target && { id: target[0], defaultValue: target[1].defaultValue },
    };
  });
}

export function newBox(metric: Metric, def: ModuleDef, colour: Colour): Box {
  const widget = plotWidget(def, metric.fieldId);
  return {
    id: crypto.randomUUID(),
    moduleId: metric.moduleId,
    fieldId: metric.fieldId,
    title: '',
    chart: widget?.kind === 'bar' ? 'bars' : 'line',
    colour,
    wide: false,
    average: widget?.rollingAverageDays !== undefined,
  };
}

type CustomWidget = Extract<WidgetDef, { kind: 'custom' }>;

/** A box that a module draws itself. */
export interface Custom {
  key: string;
  moduleId: string;
  moduleName: string;
  widget: CustomWidget;
}

export function customsOf(def: ModuleDef): Custom[] {
  return def.widgets
    .filter((w): w is CustomWidget => w.kind === 'custom')
    .map((widget) => ({ key: `${def.id}/${widget.id}`, moduleId: def.id, moduleName: def.name, widget }));
}

export function newCustomBox(custom: Custom, colour: Colour = 'blue'): Box {
  return {
    id: crypto.randomUUID(), moduleId: custom.moduleId, fieldId: custom.widget.id,
    title: '', chart: 'line', colour, wide: false, average: false,
  };
}

/** Each thing these modules can show by default, in order. All one blue, to keep the page calm; any box can be recoloured. */
function suggestions(def: ModuleDef, options?: ModuleOptions): { key: string; box: () => Box }[] {
  const charted = new Set(def.widgets.flatMap((w) => ('field' in w && w.kind !== 'average-card' ? [w.field] : [])));
  return [
    ...metricsOf(def, options).filter((m) => charted.has(m.fieldId)).map((m) => ({ key: `${m.moduleId}/${m.fieldId}`, box: () => newBox(m, def, 'blue') })),
    ...customsOf(def).map((c) => ({ key: c.key, box: () => newCustomBox(c) })),
  ];
}

/** Metrics that every layout had been offered before layouts noted it themselves. */
const OFFERED_BEFORE_NOTES = [
  'bodyweight/weight', 'sleep/hours', 'sleep/quality', 'energy-mood/energy', 'energy-mood/mood', 'stress/stress', 'steps/steps',
  'nutrition/kcal', 'nutrition/protein', 'study/hours', 'water/litres', 'alcohol/units', 'body-measurements/waist',
];

export interface Layout {
  boxes: Box[];
  /** What has had a box here, so that one the user removed isn't mistaken for a new one. */
  offered: string[];
}

/** What is stored: the boxes, then the note of what was offered. */
export function toSaved({ boxes, offered }: Layout): unknown[] {
  return [...boxes, { offered, version: 2 }];
}

/** Reads a saved layout (null = none yet), adding a box for anything switched on since. */
export function fromSaved(saved: unknown, enabled: ModuleDef[], optionsOf: (id: string) => ModuleOptions | undefined): Layout {
  const boxes = parseBoxes(saved);
  const note = Array.isArray(saved)
    ? (saved.find((s: { offered?: unknown } | null) => Array.isArray(s?.offered)) as { offered: string[]; version?: number } | undefined)
    : undefined;
  const offered = new Set(note?.offered);
  if (Array.isArray(saved) && !note?.version) for (const key of OFFERED_BEFORE_NOTES) offered.add(key);
  for (const box of boxes) offered.add(`${box.moduleId}/${box.fieldId}`);
  // Modules the user made have no known order once they're off, so those count as last.
  const order = new Map([...modules, ...enabled].map((m) => [m.id, m.order]));
  for (const def of enabled) {
    const added = suggestions(def, optionsOf(def.id)).filter((s) => !offered.has(s.key));
    // Where the default layout would have them: after the modules that come before this one.
    const after = boxes.findLastIndex((b) => (order.get(b.moduleId) ?? 135) <= def.order);
    boxes.splice(after + 1, 0, ...added.map((s) => s.box()));
    for (const { key } of added) offered.add(key);
  }
  return { boxes, offered: [...offered] };
}

/** Reads saved boxes, replacing any setting this version doesn't know. */
export function parseBoxes(saved: unknown): Box[] {
  if (!Array.isArray(saved)) return [];
  return saved.flatMap((raw: Partial<Record<keyof Box, unknown>> | null) => {
    if (typeof raw?.id !== 'string' || typeof raw.moduleId !== 'string' || typeof raw.fieldId !== 'string') return [];
    return {
      id: raw.id,
      moduleId: raw.moduleId,
      fieldId: raw.fieldId,
      title: typeof raw.title === 'string' ? raw.title : '',
      chart: typeof raw.chart === 'string' && Object.hasOwn(CHARTS, raw.chart) ? (raw.chart as ChartKind) : 'line',
      colour: COLOURS.find((c) => c === raw.colour) ?? 'blue',
      wide: raw.wide === true,
      average: raw.average === true,
      ...(typeof raw.exerciseId === 'number' && { exerciseId: raw.exerciseId }),
    };
  });
}

/** Swaps a box with its nearest visible neighbour, skipping boxes of switched-off modules. */
export function moveBox(boxes: Box[], id: string, by: -1 | 1, isVisible: (box: Box) => boolean): Box[] {
  const from = boxes.findIndex((b) => b.id === id);
  let to = from + by;
  while (boxes[to] && !isVisible(boxes[to]!)) to += by;
  if (from < 0 || !boxes[to]) return boxes;
  const next = [...boxes];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}
