import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { addDays, formatDate, isDate } from '../../shared/dates.ts';
import { Chat } from '../checkin/Chat.tsx';
import '../checkin/checkin.css';
import { PackageSection } from '../checkin/PackageSection.tsx';
import { sectionsOf } from '../checkin/progress.ts';
import { flush, useSaveStatus } from '../checkin/saveQueue.ts';
import { useDay, useToday } from '../checkin/useDay.ts';
import { useDayExtras, withExtras } from '../checkin/useDayExtras.ts';
import '../gym/gym.css';
import { NewLink } from '../packages/NewLink.tsx';
import { fetchTargets, type Targets } from '../targets.ts';
import { useModules } from '../useModules.tsx';

/** The day's values, typed straight into the list. Any past day opens the same way. */
export function Today() {
  const { date: param } = useParams();
  const today = useToday();
  const { enabled } = useModules();
  const date = param ?? today;
  if (!isDate(date) || date > today) {
    return <p className="empty">{isDate(date) ? 'That day hasn’t happened yet.' : 'That isn’t a date.'} <Link to="/">Go to today</Link></p>;
  }
  return enabled.length === 0 ? <NewLink /> : <DayPage date={date} today={today} />;
}

function titleOf(date: string, today: string): string {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  return formatDate(date, date.slice(0, 4) !== today.slice(0, 4));
}

function DayPage({ date, today }: { date: string; today: string }) {
  const navigate = useNavigate();
  const modules = useModules();
  const { enabled, optionsOf } = modules;
  const saved = useDay(date);
  const extras = useDayExtras(date);
  const day = withExtras(saved, date, extras, enabled);
  const ready = day.ready && extras.ready;
  const targets = useTargets(date);
  const status = useSaveStatus();
  const picker = useRef<HTMLInputElement>(null);

  const go = (to: string) => void navigate(to === today ? '/' : `/day/${to}`);
  const sections = sectionsOf(modules, optionsOf, day);
  const asked = sections.flatMap((s) => s.asked).filter((a) => a.state !== 'optional');
  const left = asked.filter((a) => a.state === 'unanswered').length;

  // Fields of unanswered questions with nothing in them, and fields skipped so far.
  const blank: [string, string[]][] = [];
  const skipped: [string, string[]][] = [];
  for (const { def, question, state } of asked) {
    const fieldsWith = (value: null | undefined) => question.fields.filter((id) => day.entries(def.id, [id])[id]?.value === value);
    if (state === 'unanswered') blank.push([def.id, fieldsWith(undefined)]);
    skipped.push([def.id, fieldsWith(null)]);
  }
  const setAll = (fields: [string, string[]][], value: null | undefined) => {
    for (const [moduleId, ids] of fields) {
      if (ids.length > 0) day.update(moduleId, Object.fromEntries(ids.map((id) => [id, { value, source: 'measured' as const }])));
    }
  };
  const canSkip = blank.some(([, ids]) => ids.length > 0);
  const canUnskip = skipped.some(([, ids]) => ids.length > 0);

  return (
    <div className="checkin">
      <header>
        <button type="button" className="quiet" aria-label="Previous day" onClick={() => go(addDays(date, -1))}><Chevron /></button>
        <h1>
          <button type="button" className="quiet" aria-label={`${titleOf(date, today)}, choose a day`} onClick={() => picker.current?.showPicker()}>
            {titleOf(date, today)}
          </button>
          <input
            ref={picker}
            type="date"
            tabIndex={-1}
            aria-hidden="true"
            max={today}
            value={date}
            onChange={(event) => {
              const to = event.target.value;
              if (isDate(to) && to <= today && to > '2000') go(to);
            }}
          />
        </h1>
        <button type="button" className="quiet" aria-label="Next day" disabled={date >= today} onClick={() => go(addDays(date, 1))}><Chevron next /></button>
        <p role="status" className="muted">
          {!ready || asked.length === 0 || status === 'failed' ? '' : status === 'saving' ? 'Saving…' : left === 0 ? 'Done' : `${left} left`}
        </p>
      </header>

      {saved.failed || extras.failed ? (
        <div className="empty" role="alert">
          <p>Couldn’t load this day.</p>
          <button type="button" onClick={() => { saved.retry(); extras.retry(); }}>Try again</button>
        </div>
      ) : !ready ? (
        <p className="empty">Loading…</p>
      ) : (
        <div key={date}>
          {sections.map((section) => (
            <PackageSection key={section.id} section={section} day={day} extras={extras} targets={targets} date={date} isToday={date === today} />
          ))}
          {(canSkip || canUnskip) && (
            <button type="button" className="quiet skip" onClick={() => (canSkip ? setAll(blank, null) : setAll(skipped, undefined))}>
              {canSkip ? 'Skip the rest' : 'Undo skip'}
            </button>
          )}
          <Chat date={date} />
        </div>
      )}

      {status === 'failed' && (
        <div className="notice floating" role="alert">
          <span>Not saved.</span>
          <button type="button" onClick={() => void flush()}>Try again</button>
        </div>
      )}
    </div>
  );
}

/** The daily goals in force. The page works without them, so a failure only leaves them out. */
function useTargets(date: string): Targets {
  const [targets, setTargets] = useState<Targets>(new Map());
  useEffect(() => {
    let current = true;
    fetchTargets(date).then(
      (loaded) => {
        if (current) setTargets(loaded);
      },
      (error: unknown) => console.error('Loading daily goals failed', error),
    );
    return () => {
      current = false;
    };
  }, [date]);
  return targets;
}

function Chevron({ next = false }: { next?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d={next ? 'M6 3l5 5-5 5' : 'M10 3 5 8l5 5'} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
