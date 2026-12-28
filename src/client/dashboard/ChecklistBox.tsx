import { Link } from 'react-router';
import { addDays, daysBetween, formatDate } from '../../shared/dates.ts';
import type { ModuleOptions } from '../../shared/module.ts';
import { itemsOf } from '../checkin/questions.ts';
import type { Metric } from './boxes.ts';
import type { DailyRow } from './useDailyValues.ts';

const weekday = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });

/** The last week of a checklist: a tick for done, a cross for not, blank for not logged. */
export function ChecklistBox({ metric, rows, to, options }: { metric: Metric; rows: DailyRow[]; to: string; options: ModuleOptions }) {
  const items = itemsOf(metric.field, options);
  if (items.length === 0) return <div className="box-empty"><p>Nothing to tick yet</p><Link to="/new">Choose what to log</Link></div>;
  const days = daysBetween(addDays(to, -6), to);
  const ticks = new Map(rows
    .filter((r) => r.module_id === metric.moduleId && r.field_id === metric.fieldId)
    .map((r) => [r.date, r.value as Record<string, boolean>]));
  return (
    <div className="table-scroll checks-week" tabIndex={0} role="region" aria-label={`${metric.title}, last 7 days`}>
      <table>
        <thead>
          <tr><th scope="col"><span className="sr-only">Item</span></th>{days.map((d) => <th key={d} scope="col" title={formatDate(d)}>{weekday(d)}</th>)}</tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item}>
              <th scope="row">{item}</th>
              {days.map((d) => {
                const done = ticks.get(d)?.[item];
                return (
                  <td key={d} className={done ? undefined : 'muted'}>
                    <span className="sr-only">{done === undefined ? 'Not logged' : done ? 'Yes' : 'No'}</span>
                    {done !== undefined && (
                      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                        <path d={done ? 'M3 8.500l3.500 3.500 6.500-7.500' : 'M4 4l8 8M12 4l-8 8'} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
