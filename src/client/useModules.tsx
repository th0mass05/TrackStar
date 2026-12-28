import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import type { ModuleState } from '../shared/api.ts';
import type { ModuleDef } from '../shared/module.ts';
import { modules } from './registry.ts';

interface ModulesContext {
  all: { def: ModuleDef; enabled: boolean }[];
  enabled: ModuleDef[];
  setEnabled: (id: string, enabled: boolean) => Promise<void>;
}

const Context = createContext<ModulesContext | null>(null);

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.json() as Promise<T>;
}

export function ModulesProvider({ children }: { children: ReactNode }) {
  const [states, setStates] = useState<Record<string, boolean> | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const list = await request<ModuleState[]>('/api/modules');
      setStates(Object.fromEntries(list.map((m) => [m.id, m.enabled])));
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => void load(), [load]);

  const setEnabled = useCallback(async (id: string, enabled: boolean) => {
    const saved = await request<ModuleState>(`/api/modules/${id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ enabled }),
    });
    setStates((current) => ({ ...current, [saved.id]: saved.enabled }));
  }, []);

  if (failed) {
    return (
      <div className="empty" role="alert">
        <p>Can’t reach the Trackstar server. Check that it’s running, then try again.</p>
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
