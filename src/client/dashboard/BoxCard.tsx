import { useMemo, type ReactNode } from 'react';
import { addDays, daysBetween, formatDate } from '../../shared/dates.ts';
import type { Box, Metric } from './boxes.ts';
import { BoxFrame } from './BoxFrame.tsx';
import { Chart } from './Chart.tsx';
import { ChartIcon } from './ChartIcon.tsx';
import { formatAverage, formatNumber, unitOf } from './format.ts';
import { mean, rollingAverage, weeklyRate, type Day } from './series.ts';
import type { DailyData } from './useDailyValues.ts';

interface Props {
  box: Box;
  metric: Metric;
  data: DailyData;
  from: string;
  to: string;
  asTable: boolean;
  editing: boolean;
  onEdit: () => void;
  editor: ReactNode;
  /** The day being typed in, or null when the form is closed. */
  entryDate: string | null;
  /** x is the clicked position, or null when opened from the button. */
  onEntry: (date: string, x: number | null) => void;
  entryForm: ReactNode;
}

/** Extra days loaded before the period, so averages and rates are right from its first day. */
export const LEAD_DAYS = 13;

export function BoxCard({ box, metric, data, from, to, asTable, editing, onEdit, editor, entryDate, onEntry, entryForm }: Props) {
  const { field } = metric;
  const title = box.title.trim() || metric.title;
  const unit = unitOf(field);

  const { days, average, rate } = useMemo(() => {
    const rows = new Map(
      data.rows
        .filter((r) => r.module_id === metric.moduleId && r.field_id === metric.fieldId)
        .filter((r) => typeof r.value === 'number')
        .map((r) => [r.date, r]),
    );
    const all: Day[] = daysBetween(addDays(from, -LEAD_DAYS), to).map((date) => {
      const row = rows.get(date);
      return { date, value: row ? (row.value as number) : null, estimated: row?.source === 'estimated' };
    });
    return { days: all.slice(LEAD_DAYS), average: rollingAverage(all).slice(LEAD_DAYS), rate: weeklyRate(all) };
  }, [data, metric, from, to]);

  const overall = mean(days.map((d) => d.value));
  const target = metric.target
    ? (data.targets.has(`${metric.moduleId}/${metric.target.id}`)
        ? data.targets.get(`${metric.moduleId}/${metric.target.id}`)!
        : metric.target.defaultValue)
    : null;
  const showAverage = box.average && metric.everyDays === 1 && average.some((v) => v !== null);

  // The graph itself takes new values, except where there isn't one with days on it.
  const clickable = overall !== null && !asTable && box.chart !== 'number' && box.chart !== 'histogram';

  return (
    <BoxFrame
      box={box}
      title={title}
      editing={editing}
      onEdit={onEdit}
      editor={editor}
      action={!clickable && (
        <button type="button" className="quiet add-value" onClick={() => onEntry(to, null)}>
          Add<span className="sr-only"> value to {title}</span>
        </button>
      )}
    >
      {overall === null ? (
        <div className="box-empty">
          <span className="series-ink"><ChartIcon kind={box.chart} size={36} /></span>
          <p>Nothing logged</p>
        </div>
      ) : (
        <>
          <p className={`figure${box.chart === 'number' ? ' large' : ''}`}>
            <strong>{formatAverage(overall)}</strong> {unit} average
          </p>
          <p className="muted caption">
            {[
              metric.showRate && rate && `${signed(rate.change)} ${field.unit} this week`,
              box.chart === 'number' && target !== null && `Target ${formatNumber(target)}`,
            ].filter(Boolean).join(', ')}
          </p>
          {asTable ? (
            <div className="table-scroll" tabIndex={0} role="region" aria-label={`${title} values`}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">{field.label}</th>
                    {showAverage && <th scope="col">7-day average</th>}
                  </tr>
                </thead>
                <tbody>
                  {days
                    .map((day, i) => ({ ...day, average: average[i] ?? null }))
                    .filter((day) => day.value !== null)
                    .reverse()
                    .map((day) => (
                      <tr key={day.date}>
                        <th scope="row">{formatDate(day.date, true)}</th>
                        <td>{formatNumber(day.value!)}{day.estimated && ' (estimated)'}</td>
                        {showAverage && <td>{day.average === null ? 'Too few days' : formatAverage(day.average)}</td>}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            box.chart !== 'number' && (
              <>
                <Chart
                  kind={box.chart}
                  label={title}
                  field={field}
                  days={days}
                  average={showAverage ? average : null}
                  target={target}
                  maxGap={metric.everyDays === 1 ? 2 : metric.everyDays + 3}
                  selected={entryDate}
                  onPick={onEntry}
                />
                {showAverage && box.chart !== 'histogram' && (
                  <p className="legend muted">
                    <span className={`key ${box.chart}`} /> Logged
                    <span className="key average" /> 7-day average
                  </p>
                )}
              </>
            )
          )}
        </>
      )}
      {entryForm}
    </BoxFrame>
  );
}

function signed(value: number): string {
  const text = formatNumber(Math.abs(value));
  return text === '0' ? '0' : `${value > 0 ? '+' : '−'}${text}`;
}
