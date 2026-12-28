import type { WidgetProps } from '../../client/dashboard/widgets.ts';
import '../../client/gym/gym.css';
import { RecordTable, WithRecords } from '../../client/records/WithRecords.tsx';
import nutrition from './index.ts';

function Meals({ from, to }: WidgetProps) {
  return (
    <WithRecords moduleId="nutrition" collectionId="meals" from={from} to={to}>
      {(records) => <RecordTable collection={nutrition.collections!.meals!} records={records} />}
    </WithRecords>
  );
}

export const widgets = { meals: Meals };
