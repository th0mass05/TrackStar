import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { CollectionDef } from '../../shared/module.ts';
import { formatDate, today } from '../../shared/dates.ts';
import { fetchRecords, type RecordRow } from './records.ts';
import { describe } from './RecordList.tsx';

/** Loads a collection's records in a period, newest first, and covers the wait and any failure. */
export function WithRecords({ moduleId, collectionId, from, to, children }: {
  moduleId: string;
  collectionId: string;
  from: string;
  to: string;
  children: (records: RecordRow[]) => ReactNode;
}) {
  const [records, setRecords] = useState<RecordRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setFailed(false);
    fetchRecords(from, to, { module_id: moduleId, collection_id: collectionId }).then(
      (rows) => {
        if (current) setRecords(rows.reverse());
      },
      (error: unknown) => {
        console.error('Loading records failed', error);
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [moduleId, collectionId, from, to, attempt]);

  if (failed) {
    return (
      <div className="box-empty" role="alert">
        <p>Couldn’t load this.</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
      </div>
    );
  }
  if (!records) return <div className="box-empty" />;
  if (records.length === 0) return <div className="box-empty"><p>Nothing logged</p><Link to="/">Go to today</Link></div>;
  return children(records);
}

/** Records under the day they belong to. A date opens that day to change them. */
export function RecordTable({ collection, records }: { collection: CollectionDef; records: RecordRow[] }) {
  return (
    <div className="table-scroll logged" tabIndex={0} role="region" aria-label={`${collection.label}, newest first`}>
      <table>
        <thead className="sr-only"><tr><th scope="col">Name</th><th scope="col">Amount</th></tr></thead>
        {[...Map.groupBy(records, (r) => r.date)].map(([date, day]) => (
          <tbody key={date}>
            <tr className="session">
              <th scope="rowgroup" colSpan={2}><Link to={date === today() ? '/' : `/day/${date}`}>{formatDate(date)}</Link></th>
            </tr>
            {day.map((record) => {
              const { name, amount } = describe(collection, record);
              return <tr key={record.id}><th scope="row">{name}</th><td>{amount}</td></tr>;
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}
