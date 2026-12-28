import { useEffect, useState } from 'react';
import { formatDate } from '../../shared/dates.ts';
import { flush } from '../checkin/saveQueue.ts';
import { supabase } from '../supabase.ts';
import type { Metric } from './boxes.ts';
import { Calendar } from './Calendar.tsx';

/** Every answer to a yes or no question, for a calendar to page through. */
export function useAnswers(moduleId: string, fieldId: string) {
  const [answers, setAnswers] = useState<Map<string, boolean> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setError(null);
    void (async () => {
      await flush(); // Include an answer just given on Today.
      const { data, error: failure } = await supabase
        .from('daily_values')
        .select('date, value')
        .match({ module_id: moduleId, field_id: fieldId })
        .not('value', 'is', null)
        .order('date', { ascending: false })
        .limit(1000);
      if (!current) return;
      if (failure) {
        console.error('Loading answers failed', failure);
        setError('Couldn’t load this.');
      } else setAnswers(new Map(data.map((r) => [r.date as string, r.value as boolean])));
    })();
    return () => {
      current = false;
    };
  }, [moduleId, fieldId, attempt]);

  /** undefined removes the answer. */
  async function answer(date: string, value: boolean | undefined) {
    setError(null);
    const key = { date, module_id: moduleId, field_id: fieldId };
    const table = supabase.from('daily_values');
    const { error: failure } = value === undefined
      ? await table.delete().match(key)
      : await table.upsert({ ...key, value, source: 'measured' }, { onConflict: 'user_id,date,module_id,field_id' });
    if (failure) {
      console.error('Saving an answer failed', failure);
      setError('Couldn’t save that. Try again.');
      return;
    }
    setAnswers((current) => {
      const next = new Map(current);
      if (value === undefined) next.delete(date);
      else next.set(date, value);
      return next;
    });
  }

  return { answers, error, answer, retry: () => setAttempt((n) => n + 1) };
}

/** Tapping the chosen one clears it. */
export function YesNo({ value, onAnswer }: { value: boolean | undefined; onAnswer: (value: boolean | undefined) => void }) {
  return (
    <span className="pills">
      {[true, false].map((option) => (
        <button key={String(option)} type="button" aria-pressed={value === option} onClick={() => onAnswer(value === option ? undefined : option)}>
          {option ? 'Yes' : 'No'}
        </button>
      ))}
    </span>
  );
}

/** A yes or no question as a calendar. It has its own months, so it loads its own history. */
export function YesNoBox({ metric }: { metric: Metric }) {
  const { answers, error, answer, retry } = useAnswers(metric.moduleId, metric.fieldId);
  if (!answers) {
    return (
      <div className="box-empty">
        {error && <><p role="alert">{error}</p><button type="button" onClick={retry}>Try again</button></>}
      </div>
    );
  }
  return (
    <>
      <Calendar
        emptyLabel="not logged"
        dayOf={(date) => (answers.has(date) ? { done: answers.get(date)!, label: answers.get(date) ? 'Yes' : 'No' } : undefined)}
      >
        {(date) => (
          <>
            <span>{formatDate(date)}</span>
            <YesNo value={answers.get(date)} onAnswer={(value) => void answer(date, value)} />
          </>
        )}
      </Calendar>
      {error && <p role="alert" className="error">{error}</p>}
    </>
  );
}
