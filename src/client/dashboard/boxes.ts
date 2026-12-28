import type { FieldDef, ModuleDef, ModuleOptions, WidgetDef } from '../../shared/module.ts';

export const CHARTS = {
  line: 'Line',
  dots: 'Dots',
  bars: 'Bars',
  histogram: 'Histogram',
  number: 'Number only',
} as const;
export type ChartKind = keyof typeof CHARTS;

/** Hex values are in dashboard.css as --series-*. The order was checked for colour-blind readers. */
export const COLOURS = ['blue', 'orange', 'teal', 'yellow', 'pink', 'green', 'violet', 'red'] as const;
export type Colour = (typeof COLOURS)[number];

/** One dashboard box, as saved. */
export interface Box {
  id: string;
  moduleId: string;
  fieldId: string;
  /** Blank = the metric's own name. */
  title: string;
  chart: ChartKind;
  colour: Colour;
  wide: boolean;
  average: boolean;
}

/** Something a box can show: a daily number or 1–5 score. */
export interface Metric {
  moduleId: string;
  moduleName: string;
  fieldId: string;
  title: string;
  field: FieldDef;
  weekly: boolean;
  showRate: boolean;
  target?: { id: string; defaultValue: number | null };
}

type PlotWidget = Extract<WidgetDef, { kind: 'line' | 'bar' }>;

function plotWidget(def: ModuleDef, fieldId: string): PlotWidget | undefined {
  return def.widgets.find((w): w is PlotWidget => (w.kind === 'line' || w.kind === 'bar') && w.field === fieldId);
}

export function metricsOf(def: ModuleDef): Metric[] {
  const options: ModuleOptions = Object.fromEntries(
    Object.entries(def.options ?? {}).map(([id, option]) => [id, option.default]),
  );
  return Object.entries(def.fields).flatMap(([fieldId, field]) => {
    const question = def.questions.find((q) => q.fields.includes(fieldId) && (q.when?.(options) ?? true));
    if (!question || (field.type !== 'number' && field.type !== 'scale')) return [];
    const widget = plotWidget(def, fieldId);
    const target = Object.entries(def.targets ?? {}).find(([, t]) => t.field === fieldId);
    return {
      moduleId: def.id,
      moduleName: def.name,
      fieldId,
      title: widget?.title ?? field.label,
      field,
      weekly: question.cadence === 'weekly',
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

/** Each module gets its own colour. Off modules get boxes too, hidden until they're switched on. */
export function defaultBoxes(modules: ModuleDef[]): Box[] {
  return modules
    .map((def) => ({ def, metrics: metricsOf(def).filter((m) => plotWidget(def, m.fieldId)) }))
    .filter(({ metrics }) => metrics.length > 0)
    .flatMap(({ def, metrics }, i) => metrics.map((m) => newBox(m, def, COLOURS[i % COLOURS.length]!)));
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
