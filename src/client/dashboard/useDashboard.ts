import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../supabase.ts';
import { useModules } from '../useModules.tsx';
import { fromSaved, toSaved, type Box } from './boxes.ts';

type SaveState = 'saved' | 'saving' | 'failed';

/** Loads the saved layout. Changes show at once and are saved shortly after. */
export function useDashboard() {
  const { enabled, optionsOf } = useModules();
  const [boxes, setBoxes] = useState<Box[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const latest = useRef<Box[]>([]);
  const offered = useRef<string[]>([]);
  const timer = useRef<number | undefined>(undefined);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const load = useCallback(async () => {
    setLoadFailed(false);
    const { data, error } = await supabase.from('dashboards').select('boxes').maybeSingle();
    if (error) {
      console.error('Loading the dashboard failed', error);
      setLoadFailed(true);
      return;
    }
    const layout = fromSaved(data?.boxes ?? null, enabled, optionsOf);
    latest.current = layout.boxes;
    offered.current = layout.offered;
    setBoxes(latest.current);
    // Modules are switched on and off on other pages, so this only needs to run when the dashboard opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const snapshot = latest.current;
    // One at a time, so an older layout can't land after a newer one.
    queue.current = queue.current.then(async () => {
      const { error } = await supabase.from('dashboards').upsert({ boxes: toSaved({ boxes: snapshot, offered: offered.current }) }, { onConflict: 'user_id' });
      if (error) console.error('Saving the dashboard failed', error);
      if (snapshot === latest.current) setSaveState(error ? 'failed' : 'saved');
    });
  }, []);

  const update = useCallback(
    (change: (current: Box[]) => Box[]) => {
      latest.current = change(latest.current);
      setBoxes(latest.current);
      setSaveState('saving');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(save, 500);
    },
    [save],
  );

  useEffect(() => void load(), [load]);

  useEffect(() => {
    const flush = () => {
      if (timer.current !== undefined) save();
    };
    document.addEventListener('visibilitychange', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      flush();
    };
  }, [save]);

  return { boxes, loadFailed, reload: load, update, saveState, retrySave: save };
}
