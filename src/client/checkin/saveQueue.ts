import { useSyncExternalStore } from 'react';
import type { FieldValue, Source } from '../../shared/module.ts';
import { supabase } from '../supabase.ts';

/**
 * Saves answers as they're given. It lives outside React so that leaving the
 * page doesn't lose an answer that is still being saved or has failed.
 */
export interface Change {
  date: string;
  module_id: string;
  field_id: string;
  /** null = skipped; undefined = delete the answer. */
  value: FieldValue | null | undefined;
  source: Source;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

const pending = new Map<string, Change>();
const listeners = new Set<() => void>();
let status: SaveStatus = 'idle';
let timer: ReturnType<typeof setTimeout> | undefined;
let running: Promise<void> | null = null;

export const keyOf = (c: Pick<Change, 'date' | 'module_id' | 'field_id'>) => `${c.date}/${c.module_id}/${c.field_id}`;

function setStatus(next: SaveStatus) {
  status = next;
  for (const listener of listeners) listener();
}

async function write(changes: Change[]) {
  const table = () => supabase.from('daily_values');
  const upserts = changes.filter((c) => c.value !== undefined);
  const deletes = changes.filter((c) => c.value === undefined);
  const results = await Promise.all([
    ...(upserts.length > 0 ? [table().upsert(upserts, { onConflict: 'user_id,date,module_id,field_id' })] : []),
    ...deletes.map((c) => table().delete().match({ date: c.date, module_id: c.module_id, field_id: c.field_id })),
  ]);
  const failed = results.find((r) => r.error);
  if (failed) throw failed.error;
}

async function run() {
  while (pending.size > 0) {
    const batch = [...pending.values()];
    try {
      await write(batch);
    } catch (error) {
      console.error('Saving answers failed', error);
      setStatus('failed');
      return;
    }
    for (const change of batch) {
      // Leave it if it was changed again while this was saving.
      if (pending.get(keyOf(change)) === change) pending.delete(keyOf(change));
    }
  }
  setStatus('saved');
}

/** Saves everything waiting now. Never throws: a failure shows in the status. */
export function flush(): Promise<void> {
  clearTimeout(timer);
  if (pending.size === 0 && !running) return Promise.resolve();
  if (!running) {
    setStatus('saving');
    running = run().finally(() => {
      running = null;
    });
  }
  return running;
}

/** Waits a moment first, so repeated taps and typing become one save. */
export function queue(changes: Change[]) {
  for (const change of changes) pending.set(keyOf(change), change);
  setStatus('saving');
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), 400);
}

/** Answers the database doesn't have yet. */
export function unsaved(): Change[] {
  return [...pending.values()];
}

export function useSaveStatus(): SaveStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => status,
  );
}

// Absent when a test loads this outside a browser.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
  window.addEventListener('beforeunload', (event) => {
    if (pending.size > 0) event.preventDefault();
  });
}
