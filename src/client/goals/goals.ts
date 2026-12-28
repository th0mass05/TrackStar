import type { TargetDef } from '../../shared/module.ts';
import { isDate } from '../../shared/dates.ts';

export type Direction = TargetDef['direction'];
export const DIRECTIONS: Record<Direction, string> = { 'at-least': 'At least', 'at-most': 'At most', 'close-to': 'About' };

/** Something to reach later. */
export interface Milestone {
  /** latest = a level, e.g. bodyweight. total = added up since the goal began. strength = an estimated 1RM. */
  kind: 'latest' | 'total' | 'strength';
  /** "module/field", or for strength the exercise's name. */
  of: string;
  target: number;
  by: string | null;
}

/** Stored in its module_settings row. The daily amounts are in the targets table, so past days keep theirs. */
export interface Goal {
  title: string;
  /** Item keys ("module/part") it tracks. */
  items: string[];
  /** `of` is "module/field". */
  daily: { of: string; direction: Direction }[];
  milestones: Milestone[];
  created: string;
}

/** A ready-made goal. The numbers are always the user's own. */
export interface Preset {
  id: string;
  title: string;
  items: string[];
  /** Where the usual direction of a daily target doesn't fit this goal. */
  directions?: Record<string, Direction>;
  milestone?: Pick<Milestone, 'kind' | 'of'>;
}

export const PRESETS: Preset[] = [
  {
    id: 'lose-weight', title: 'Lose weight',
    items: ['bodyweight/weight', 'nutrition/calories', 'nutrition/macros', 'steps/steps', 'training/attendance'],
    directions: { 'nutrition/kcal': 'at-most' },
    milestone: { kind: 'latest', of: 'bodyweight/weight' },
  },
  {
    id: 'bulk', title: 'Bulk',
    items: ['bodyweight/weight', 'nutrition/calories', 'nutrition/macros', 'training/attendance', 'training/sets', 'training/strength'],
    directions: { 'nutrition/kcal': 'at-least' },
    milestone: { kind: 'latest', of: 'bodyweight/weight' },
  },
  {
    id: 'strength', title: 'Reach strength goals',
    items: ['training/attendance', 'training/sets', 'training/strength', 'training/energy', 'nutrition/macros', 'sleep/times'],
    milestone: { kind: 'strength', of: '' },
  },
  {
    id: 'study', title: 'Study',
    items: ['study/hours', 'study/lessons', 'sleep/times', 'sleep/morningEnergy'],
    milestone: { kind: 'total', of: 'study/hours' },
  },
  { id: 'read', title: 'Read more', items: ['study/pages'], milestone: { kind: 'total', of: 'study/pages' } },
  { id: 'sleep', title: 'Sleep better', items: ['sleep/times', 'sleep/quality', 'sleep/morningEnergy', 'substances/caffeine'] },
  {
    id: 'save', title: 'Save money', items: ['spending/total', 'spending/purchases', 'spending/categories', 'money/saved'],
    milestone: { kind: 'total', of: 'money/saved' },
  },
  { id: 'drink', title: 'Drink less', items: ['alcohol/units'] },
];

/** Reads a stored goal, dropping anything this version can't use. */
export function parseGoal(raw: unknown): Goal | null {
  const g = raw as Partial<Goal> | null | undefined;
  if (typeof g?.title !== 'string' || !g.title.trim()) return null;
  const list = <T,>(value: T[] | undefined): T[] => (Array.isArray(value) ? value : []);
  return {
    title: g.title,
    items: list(g.items).filter((i) => typeof i === 'string'),
    daily: list(g.daily).filter((d) => typeof d?.of === 'string' && Object.hasOwn(DIRECTIONS, d.direction)),
    milestones: list(g.milestones)
      .filter((m) => typeof m?.of === 'string' && Number.isFinite(m.target) && ['latest', 'total', 'strength'].includes(m.kind))
      .map((m) => ({ ...m, by: isDate(m.by) ? m.by : null })),
    created: typeof g.created === 'string' ? g.created : '',
  };
}

export function isMet(direction: Direction, value: number, target: number): boolean {
  if (direction === 'at-least') return value >= target;
  if (direction === 'at-most') return value <= target;
  return Math.abs(value - target) <= Math.abs(target) * 0.05;
}

/** Where a milestone began and where it is now, from dated values, oldest first. null = nothing logged. */
export function standing(kind: Milestone['kind'], values: { date: string; value: number }[], created: string): { start: number; now: number } | null {
  if (kind === 'total') return { start: 0, now: values.filter((v) => v.date >= created).reduce((sum, v) => sum + v.value, 0) };
  const first = values.findLast((v) => v.date <= created) ?? values[0];
  if (!first) return null;
  // Strength counts the best so far, as one lighter day doesn't undo it.
  const since = values.filter((v) => v.date >= first.date).map((v) => v.value);
  return { start: first.value, now: kind === 'strength' ? Math.max(...since) : since.at(-1)! };
}

/** `done` runs from 0 to 1. `perWeek` is the change still needed each week, or null without a date ahead. */
export function outlook({ start, now }: { start: number; now: number }, target: number, by: string | null, today: string) {
  const reached = start <= target ? now >= target : now <= target;
  const done = reached ? 1 : Math.max(0, Math.min(1, (now - start) / (target - start)));
  const weeks = by ? (Date.parse(by) - Date.parse(today)) / 604_800_000 : 0;
  return { reached, done, left: Math.abs(target - now), perWeek: !reached && weeks > 0 ? (target - now) / weeks : null };
}
