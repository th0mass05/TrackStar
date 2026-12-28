import { Link } from 'react-router';
import { formatDate, today } from '../../shared/dates.ts';
import type { Metric } from './boxes.ts';
import type { DailyRow } from './useDailyValues.ts';

/** Times and text can't be charted, so they're listed. A date opens that day to change it. */
export function ValueList({ metric, rows, from }: { metric: Metric; rows: DailyRow[]; from: string }) {
  const mine = rows
    .filter((r) => r.module_id === metric.moduleId && r.field_id === metric.fieldId && r.date >= from)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  if (mine.length === 0) return <div className="box-empty"><p>Nothing logged</p><Link to="/">Go to today</Link></div>;
  return (
    <div className="table-scroll values" tabIndex={0} role="region" aria-label={`${metric.title}, newest first`}>
      <table>
        <thead className="sr-only"><tr><th scope="col">Date</th><th scope="col">{metric.title}</th></tr></thead>
        <tbody>
          {mine.map((r) => (
            <tr key={r.date}>
              <th scope="row"><Link to={r.date === today() ? '/' : `/day/${r.date}`}>{formatDate(r.date)}</Link></th>
              <td>{String(r.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
