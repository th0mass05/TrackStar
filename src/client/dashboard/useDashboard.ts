import { useCallback, useEffect, useRef, useState } from 'react';
import { modules } from '../registry.ts';
import { supabase } from '../supabase.ts';
import { defaultBoxes, parseBoxes, type Box } from './boxes.ts';

type SaveState = 'saved' | 'saving' | 'failed';

/** Loads the saved layout. Changes show at once and are saved shortly after. */
export function useDashboard() {
  const [boxes, setBoxes] = useState<Box[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const latest = useRef<Box[]>([]);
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
    latest.current = data ? parseBoxes(data.boxes) : defaultBoxes(modules);
    setBoxes(latest.current);
  }, []);

  const save = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const snapshot = latest.current;
    // One at a time, so an older layout can't land after a newer one.
    queue.current = queue.current.then(async () => {
      const { error } = await supabase.from('dashboards').upsert({ boxes: snapshot }, { onConflict: 'user_id' });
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
