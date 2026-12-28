import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ModuleOptions } from '../shared/module.ts';
import { activeOptions, catalogueOf, isLegacy, rowsFor, savedOptions, SETUP, type Catalogue, type Rows, type SavedRow } from './catalogue.ts';
import { isCustom, type CustomModule } from './customModules.ts';
import type { Goal } from './goals/goals.ts';
import { supabase } from './supabase.ts';

/** Every function that saves throws if it can't, leaving things as they were. */
interface ModulesContext extends Catalogue {
  /** The options in force. */
  optionsOf: (moduleId: string) => ModuleOptions;
  /** The options as saved, for editing. */
  savedOptionsOf: (moduleId: string) => ModuleOptions;
  setOptions: (moduleId: string, change: ModuleOptions) => Promise<void>;
  /** Switches items on or off by key. */
  setItems: (changes: Map<string, boolean>) => Promise<void>;
  /** Starts tracking something the user made up, and returns its item key. */
  addModule: (module: Omit<CustomModule, 'created'>) => Promise<string>;
  /** Deletes a module the user made, with everything logged in it. */
  deleteModule: (id: string) => Promise<void>;
  /** Also switches on everything in it. A null id makes a new one. */
  savePackage: (id: string | null, title: string, items: string[]) => Promise<void>;
  /** A null id makes a new one. Switches on what the goal needs. */
  saveGoal: (id: string | null, goal: Goal) => Promise<void>;
  /** For packages and goals. The modules in them stay on. */
  deleteRow: (id: string) => Promise<void>;
}

const Context = createContext<ModulesContext | null>(null);

/** Whether anything was logged or saved before packages existed. */
async function hasHistory(): Promise<boolean> {
  const results = await Promise.all([
    supabase.from('daily_values').select('date').limit(1),
    supabase.from('dashboards').select('user_id').limit(1),
    supabase.from('training_sessions').select('id').limit(1),
  ]);
  for (const { error } of results) if (error) throw error;
  return results.some(({ data }) => (data?.length ?? 0) > 0);
}

async function fetchRows(): Promise<Rows> {
  const { data, error } = await supabase.from('module_settings').select('module_id, enabled, options');
  if (error) throw error;
  const rows: Rows = Object.fromEntries(data.map((row) => [
    row.module_id as string,
    { enabled: row.enabled as boolean, options: (row.options ?? {}) as SavedRow['options'] },
  ]));
  if (rows[SETUP]) return rows;
  // Kept in memory until the first change, so that opening the app writes nothing.
  return { ...rows, [SETUP]: { enabled: true, options: { legacy: data.length > 0 || (await hasHistory()) } } };
}

export function ModulesProvider({ children }: { children: ReactNode }) {
  const [rows, setRows] = useState<Rows | null>(null);
  const [failed, setFailed] = useState(false);
  /** The newest rows, so that two saves in a row build on each other. */
  const latest = useRef<Rows>({});

  const load = useCallback(() => {
    setFailed(false);
    fetchRows().then(
      (loaded) => {
        latest.current = loaded;
        setRows(loaded);
      },
      (error: unknown) => {
        console.error('Loading module settings failed', error);
        setFailed(true);
      },
    );
  }, []);
  useEffect(load, [load]);

  const actions = useMemo(() => {
    async function save(changed: Rows) {
      const all = { [SETUP]: { enabled: true, options: { legacy: isLegacy(latest.current) } }, ...changed };
      // user_id is filled in by the database.
      const { error } = await supabase
        .from('module_settings')
        .upsert(Object.entries(all).map(([module_id, row]) => ({ module_id, ...row })), { onConflict: 'user_id,module_id' });
      if (error) throw error;
      latest.current = { ...latest.current, ...changed };
      setRows(latest.current);
    }
    async function deleteRow(id: string) {
      const { error } = await supabase.from('module_settings').delete().eq('module_id', id);
      if (error) throw error;
      latest.current = Object.fromEntries(Object.entries(latest.current).filter(([key]) => key !== id));
      setRows(latest.current);
    }
    const turningOn = (items: string[]) => rowsFor(latest.current, catalogueOf(latest.current), new Map(items.map((key) => [key, true])));
    return {
      deleteRow,
      setItems: (changes: Map<string, boolean>) => save(rowsFor(latest.current, catalogueOf(latest.current), changes)),
      setOptions: (id: string, change: ModuleOptions) => {
        // Pin which parts are on, as a row without that note is read as an older one.
        const { items } = catalogueOf(latest.current);
        const parts = items.filter((i) => i.def.id === id && i.on).map((i) => i.partId);
        return save({ [id]: { enabled: parts.length > 0, options: { ...latest.current[id]?.options, parts, ...change } } });
      },
      addModule: async (module: Omit<CustomModule, 'created'>) => {
        const id = `custom-${crypto.randomUUID()}`;
        await save({ [id]: { enabled: true, options: { custom: { ...module, created: new Date().toISOString() } } } });
        return `${id}/value`;
      },
      deleteModule: async (id: string) => {
        if (!isCustom(id)) throw new Error('Only modules the user made can be deleted');
        // The answers go first: if the second step fails, the module is still there to try again.
        for (const table of ['daily_values', 'targets']) {
          const { error } = await supabase.from(table).delete().eq('module_id', id);
          if (error) throw error;
        }
        await deleteRow(id);
      },
      savePackage: (id: string | null, title: string, items: string[]) => {
        const key = id ?? `package-${crypto.randomUUID()}`;
        const before = latest.current[key]?.options.package as { created?: string } | undefined;
        const created = before?.created ?? new Date().toISOString();
        return save({ ...turningOn(items), [key]: { enabled: true, options: { package: { title, items, created } } } });
      },
      saveGoal: (id: string | null, goal: Goal) =>
        save({ ...turningOn(goal.items), [id ?? `goal-${crypto.randomUUID()}`]: { enabled: true, options: { goal } } }),
    };
  }, []);

  const value = useMemo<ModulesContext | null>(() => {
    if (!rows) return null;
    const catalogue = catalogueOf(rows);
    const defOf = (id: string) => catalogue.items.find((i) => i.def.id === id)?.def;
    return {
      ...catalogue,
      ...actions,
      savedOptionsOf: (id) => savedOptions(defOf(id), rows[id]),
      optionsOf: (id) => {
        const def = defOf(id);
        return def ? activeOptions(def, catalogue.items.filter((i) => i.def.id === id && i.on).map((i) => i.partId), rows[id]) : {};
      },
    };
  }, [rows, actions]);

  if (failed) {
    return (
      <main className="empty" role="alert">
        <p>Couldn’t load your settings. Check your connection, then try again.</p>
        <button type="button" onClick={load}>Try again</button>
      </main>
    );
  }
  if (!value) return <main><p className="empty">Loading…</p></main>;
  return <Context value={value}>{children}</Context>;
}

export function useModules(): ModulesContext {
  const value = use(Context);
  if (!value) throw new Error('useModules must be used inside ModulesProvider');
  return value;
}
