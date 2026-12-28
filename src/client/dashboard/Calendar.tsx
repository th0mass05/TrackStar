import { useState, type ReactNode } from 'react';
import { addDays, daysBetween, formatDate, today } from '../../shared/dates.ts';

export interface CalendarDay {
  /** A filled day with a tick, or an empty one with a cross. */
  done: boolean;
  label: string;
}

interface Props {
  dayOf: (date: string) => CalendarDay | undefined;
  emptyLabel: string;
  /** Shown under the month for the day that was tapped. */
  children: (date: string) => ReactNode;
}

function addMonths(month: string, by: number): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
}

/** One month, with the days something was done filled in. */
export function Calendar({ dayOf, emptyLabel, children }: Props) {
  const now = today();
  const [month, setMonth] = useState(now.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const days = daysBetween(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1));
  const blanks = (new Date(`${month}-01T00:00:00Z`).getUTCDay() + 6) % 7; // Weeks start on Monday.
  const count = days.filter((d) => dayOf(d)?.done).length;
  const name = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  function go(by: number) {
    setMonth(addMonths(month, by));
    setPicked(null);
  }

  return (
    <>
      <div className="month">
        <button type="button" className="quiet" aria-label="Previous month" onClick={() => go(-1)}><Icon d="M10 3 5 8l5 5" /></button>
        <span aria-live="polite">{name}</span>
        <button type="button" className="quiet" aria-label="Next month" disabled={month >= now.slice(0, 7)} onClick={() => go(1)}><Icon d="M6 3l5 5-5 5" /></button>
        <span className="muted">{count} {count === 1 ? 'day' : 'days'}</span>
      </div>
      <div className="calendar">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="muted" aria-hidden="true">{d}</span>)}
        {days.map((date, i) => {
          const day = dayOf(date);
          return (
            <button
              key={date}
              type="button"
              className={day?.done ? 'done' : undefined}
              style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}
              disabled={date > now}
              title={day?.label}
              aria-label={`${formatDate(date)}, ${day?.label ?? emptyLabel}`}
              aria-pressed={picked === date}
              onClick={() => setPicked(picked === date ? null : date)}
            >
              {Number(date.slice(8))}
              {day && <Icon size={12} d={day.done ? 'M3 8.500l3.500 3.500 6.500-7.500' : 'M4 4l8 8M12 4l-8 8'} />}
            </button>
          );
        })}
      </div>
      <div className="picked">{picked && children(picked)}</div>
    </>
  );
}

function Icon({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
