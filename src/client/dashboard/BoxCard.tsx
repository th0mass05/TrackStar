import { useMemo, type ReactNode } from 'react';
import { addDays, daysBetween, formatDate } from '../../shared/dates.ts';
import type { Box, Metric } from './boxes.ts';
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
  includeEstimates: boolean;
  asTable: boolean;
  editing: boolean;
  onEdit: () => void;
  editor: ReactNode;
}

/** Extra days loaded before the period, so averages and rates are right from its first day. */
export const LEAD_DAYS = 13;

export function BoxCard({ box, metric, data, from, to, includeEstimates, asTable, editing, onEdit, editor }: Props) {
  const { field } = metric;
  const title = box.title.trim() || metric.title;
  const unit = unitOf(field);

  const { days, average, rate } = useMemo(() => {
    const rows = new Map(
      data.rows
        .filter((r) => r.module_id === metric.moduleId && r.field_id === metric.fieldId)
        .filter((r) => typeof r.value === 'number' && (includeEstimates || r.source === 'measured'))
        .map((r) => [r.date, r]),
    );
    const all: Day[] = daysBetween(addDays(from, -LEAD_DAYS), to).map((date) => {
      const row = rows.get(date);
      return { date, value: row ? (row.value as number) : null, estimated: row?.source === 'estimated' };
    });
    return { days: all.slice(LEAD_DAYS), average: rollingAverage(all).slice(LEAD_DAYS), rate: weeklyRate(all) };
  }, [data, metric, from, to, includeEstimates]);

  const overall = mean(days.map((d) => d.value));
  const logged = days.filter((d) => d.value !== null);
  const target = metric.target
    ? (data.targets.has(`${metric.moduleId}/${metric.target.id}`)
        ? data.targets.get(`${metric.moduleId}/${metric.target.id}`)!
        : metric.target.defaultValue)
    : null;
  const showAverage = box.average && !metric.weekly && average.some((v) => v !== null);

  return (
    <section
      className={`box${box.wide ? ' wide' : ''}${editing ? ' editing' : ''}`}
      data-colour={box.colour}
      data-box={box.id}
      aria-label={title}
    >
      <header>
        <h2><span className="dot" aria-hidden="true" />{title}</h2>
        <button type="button" className="quiet" aria-expanded={editing} onClick={onEdit}>
          {editing ? 'Close' : 'Edit'}<span className="sr-only"> {title}</span>
        </button>
      </header>

      {overall === null ? (
        <div className="box-empty">
          <span className="series-ink"><ChartIcon kind={box.chart} size={36} /></span>
          <p>Nothing logged in this period. {field.label} will show here once you log it.</p>
        </div>
      ) : (
        <>
          <p className={`figure${box.chart === 'number' ? ' large' : ''}`}>
            <strong>{formatAverage(overall)}</strong> {unit}
          </p>
          <p className="muted caption">
            Average of {logged.length} logged {logged.length === 1 ? 'day' : 'days'}
            {box.chart === 'number' && target !== null && `, target ${formatNumber(target)}`}
            {metric.showRate && rate && (
              <>
                {'. Last 7 days: '}
                {signed(rate.change)} {field.unit}/week ({signed(rate.percent)}%)
              </>
            )}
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
                  maxGap={metric.weekly ? 10 : 2}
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
      {editing && editor}
    </section>
  );
}

function signed(value: number): string {
  const text = formatNumber(Math.abs(value));
  return text === '0' ? '0' : `${value > 0 ? '+' : '−'}${text}`;
}
