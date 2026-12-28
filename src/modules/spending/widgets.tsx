import type { WidgetProps } from '../../client/dashboard/widgets.ts';
import { formatNumber } from '../../client/dashboard/format.ts';
import '../../client/gym/gym.css';
import { RecordTable, WithRecords } from '../../client/records/WithRecords.tsx';
import spending from './index.ts';

function Purchases({ from, to }: WidgetProps) {
  return (
    <WithRecords moduleId="spending" collectionId="purchases" from={from} to={to}>
      {(records) => <RecordTable collection={spending.collections!.purchases!} records={records} />}
    </WithRecords>
  );
}

function Categories({ from, to }: WidgetProps) {
  return (
    <WithRecords moduleId="spending" collectionId="purchases" from={from} to={to}>
      {(records) => {
        const totals = [...Map.groupBy(records, (r) => String(r.data.category ?? 'No category'))]
          .map(([name, of]) => ({ name, total: of.reduce((sum, r) => sum + Number(r.data.amount ?? 0), 0) }))
          .sort((a, b) => b.total - a.total);
        return (
          <>
            <p className="figure"><strong>{formatNumber(totals.reduce((sum, t) => sum + t.total, 0))}</strong> on purchases</p>
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Spending by category">
              <table>
                <thead className="sr-only"><tr><th scope="col">Category</th><th scope="col">Spent</th></tr></thead>
                <tbody>{totals.map((t) => <tr key={t.name}><th scope="row">{t.name}</th><td>{formatNumber(t.total)}</td></tr>)}</tbody>
              </table>
            </div>
          </>
        );
      }}
    </WithRecords>
  );
}

export const widgets = { purchases: Purchases, categories: Categories };
