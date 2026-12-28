import { withParts, type ModuleDef, type ModuleOptions } from '../shared/module.ts';
import { PACKAGES } from '../shared/packages.ts';
import { isCustom, parseCustom, toModule } from './customModules.ts';
import { parseGoal, type Goal } from './goals/goals.ts';
import { modules } from './registry.ts';

/**
 * Works out what the user tracks from their module_settings rows:
 *   <module id>        options.parts = the parts that are on, plus the module's own options
 *   custom-<uuid>      a module they made (options.custom)
 *   package-<uuid>     a package they made (options.package)
 *   goal-<uuid>        a goal (options.goal)
 *   _setup             written with the first change; `legacy` = the account predates packages
 */
export interface SavedRow {
  enabled: boolean;
  options: Record<string, unknown>;
}
export type Rows = Record<string, SavedRow>;

export const SETUP = '_setup';

/** What was on by default, and which parts a module had, before packages existed. */
const LEGACY_ON = new Set(['bodyweight', 'sleep', 'energy-mood', 'steps', 'nutrition', 'training', 'supplements', 'notes']);
const LEGACY_PARTS: Record<string, string[]> = {
  sleep: ['times', 'quality'],
  nutrition: ['calories', 'macros'],
  training: ['attendance', 'sets', 'strength'],
  study: ['hours'],
};

/** One module as the user sees it: something to switch on or off. */
export interface Item {
  /** "module/part". Stored in packages and goals. */
  key: string;
  name: string;
  /** The package it comes in, or null. */
  packageId: string | null;
  on: boolean;
  def: ModuleDef;
  partId: string;
}

export interface Package {
  id: string;
  name: string;
  custom: boolean;
  /** Item keys. */
  items: string[];
}

export interface Catalogue {
  items: Item[];
  /** Modules with something on, holding only the parts that are on. */
  enabled: ModuleDef[];
  /** Ready-made ones, then the user's. */
  packages: Package[];
  goals: { id: string; goal: Goal }[];
}

function partsOn(def: ModuleDef, row: SavedRow | undefined, legacy: boolean): string[] {
  const all = Object.keys(def.parts);
  if (Array.isArray(row?.options.parts)) return all.filter((id) => (row.options.parts as unknown[]).includes(id));
  const on = row?.enabled ?? (legacy && LEGACY_ON.has(def.id));
  return on ? (LEGACY_PARTS[def.id] ?? all) : [];
}

export function isLegacy(rows: Rows): boolean {
  return rows[SETUP]?.options.legacy === true;
}

export function catalogueOf(rows: Rows): Catalogue {
  const legacy = isLegacy(rows);
  const made = Object.entries(rows)
    .flatMap(([id, row]) => {
      const custom = isCustom(id) ? parseCustom(row.options.custom) : null;
      return custom ? [{ id, custom }] : [];
    })
    .sort((a, b) => a.custom.created.localeCompare(b.custom.created))
    .map(({ id, custom }) => toModule(id, custom));
  const all = [...modules, ...made].sort((a, b) => a.order - b.order);

  const items: Item[] = [];
  const enabled: ModuleDef[] = [];
  for (const def of all) {
    const on = partsOn(def, rows[def.id], legacy);
    if (on.length > 0) enabled.push(withParts(def, on));
    for (const [partId, part] of Object.entries(def.parts)) {
      items.push({ key: `${def.id}/${partId}`, name: part.name, packageId: part.package ?? null, on: on.includes(partId), def, partId });
    }
  }

  const known = new Set(items.map((i) => i.key));
  const builtIn = PACKAGES.map(({ id, name }) => ({
    id, name, custom: false, items: items.filter((i) => i.packageId === id).map((i) => i.key),
  }));
  const own = Object.entries(rows).flatMap(([id, row]) => {
    const p = id.startsWith('package-') ? (row.options.package as { title?: unknown; items?: unknown; created?: unknown } | undefined) : undefined;
    if (typeof p?.title !== 'string' || !Array.isArray(p.items)) return [];
    return [{ id, name: p.title, custom: true, items: p.items.filter((k): k is string => known.has(k as string)), created: String(p.created) }];
  }).sort((a, b) => a.created.localeCompare(b.created)).map(({ created: _, ...p }) => p);

  const goals = Object.entries(rows).flatMap(([id, row]) => {
    const goal = id.startsWith('goal-') ? parseGoal(row.options.goal) : null;
    return goal ? [{ id, goal }] : [];
  }).sort((a, b) => a.goal.created.localeCompare(b.goal.created));

  return { items, enabled, packages: [...builtIn, ...own], goals };
}

/** Where an item is shown on Today: a package the user made that holds it, else the one it comes in. */
export function homeOf(key: string, packages: Package[]): Package | null {
  return packages.find((p) => p.custom && p.items.includes(key)) ?? packages.find((p) => p.items.includes(key)) ?? null;
}

/** Saved options with defaults for any not set. */
export function savedOptions(def: ModuleDef | undefined, row: SavedRow | undefined): ModuleOptions {
  const defaults = Object.fromEntries(Object.entries(def?.options ?? {}).map(([id, o]) => [id, o.default]));
  return { ...defaults, ...(row?.options as ModuleOptions | undefined) };
}

/** The same, with options that need a part that is off put back to their defaults. */
export function activeOptions(def: ModuleDef, on: string[], row: SavedRow | undefined): ModuleOptions {
  const options = savedOptions(def, row);
  for (const [id, option] of Object.entries(def.options ?? {})) {
    if (option.needs?.some((part) => !on.includes(part))) options[id] = option.default;
  }
  return options;
}

/** The rows to save so that these items are on or off. Other parts and options are kept. */
export function rowsFor(rows: Rows, catalogue: Catalogue, changes: Map<string, boolean>): Rows {
  const next: Rows = {};
  for (const item of catalogue.items) {
    if (!changes.has(item.key)) continue;
    const { id } = item.def;
    next[id] ??= {
      enabled: false,
      options: { ...rows[id]?.options, parts: catalogue.items.filter((i) => i.def.id === id && (changes.get(i.key) ?? i.on)).map((i) => i.partId) },
    };
    next[id].enabled = (next[id].options.parts as string[]).length > 0;
  }
  return next;
}
