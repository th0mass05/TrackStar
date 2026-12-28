import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import type { ModuleDef } from '../shared/module.ts';
import { modules } from './registry.ts';
import { supabase } from './supabase.ts';

interface ModulesContext {
  all: { def: ModuleDef; enabled: boolean }[];
  enabled: ModuleDef[];
  setEnabled: (id: string, enabled: boolean) => Promise<void>;
}

const Context = createContext<ModulesContext | null>(null);

export function ModulesProvider({ children }: { children: ReactNode }) {
  const [states, setStates] = useState<Record<string, boolean> | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    const { data, error } = await supabase.from('module_settings').select('module_id, enabled');
    if (error) {
      console.error('Loading module settings failed', error);
      setFailed(true);
      return;
    }
    setStates(Object.fromEntries(data.map((row) => [row.module_id as string, row.enabled as boolean])));
  }, []);

  useEffect(() => void load(), [load]);

  const setEnabled = useCallback(async (id: string, enabled: boolean) => {
    // user_id is filled in by the database.
    const { error } = await supabase
      .from('module_settings')
      .upsert({ module_id: id, enabled }, { onConflict: 'user_id,module_id' });
    if (error) throw error;
    setStates((current) => ({ ...current, [id]: enabled }));
  }, []);

  if (failed) {
    return (
      <div className="empty" role="alert">
        <p>Couldn’t load your settings. Check your connection, then try again.</p>
        <button type="button" onClick={() => void load()}>Try again</button>
      </div>
    );
  }
  if (!states) return <p className="empty">Loading…</p>;

  const all = modules.map((def) => ({ def, enabled: states[def.id] ?? def.defaultEnabled }));
  return (
    <Context value={{ all, enabled: all.filter((m) => m.enabled).map((m) => m.def), setEnabled }}>
      {children}
    </Context>
  );
}

export function useModules(): ModulesContext {
  const value = use(Context);
  if (!value) throw new Error('useModules must be used inside ModulesProvider');
  return value;
}
