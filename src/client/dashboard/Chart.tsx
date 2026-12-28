import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import type { FieldDef } from '../../shared/module.ts';
import { formatDate } from '../../shared/dates.ts';
import type { ChartKind } from './boxes.ts';
import { formatAverage, formatNumber, unitOf } from './format.ts';
import { histogram, mean, niceTicks, segments, type Day } from './series.ts';

interface Props {
  kind: Exclude<ChartKind, 'number'>;
  label: string;
  field: FieldDef;
  days: Day[];
  /** One value per day, or null to leave the average off. */
  average: (number | null)[] | null;
  target: number | null;
  maxGap: number;
  /** Marks each value on a line. */
  dots?: boolean;
  /** The day being edited, marked on the chart. */
  selected: string | null;
  /** Called with a day and its horizontal position. Histograms have no days to pick. */
  onPick: (date: string, x: number) => void;
  /** What a click does on a day with or without a value, if not entering one. Must not change between renders. */
  pickHint?: (logged: boolean) => string | null;
}

/** One hoverable position: a day, a week of bars, or a histogram bin. */
interface Mark {
  /** Left edge and width as fractions of the plot. */
  start: number;
  size: number;
  value: number | null;
  heading: string;
  reading: string;
  notes: string[];
  /** The last day it covers. */
  day: number | null;
}

const HEIGHT = 190;
const TOP = 18;
const BOTTOM = 24;
const PLOT = HEIGHT - TOP - BOTTOM;
/** Room for half of the last date label. */
const RIGHT = 18;

function axisLabel(value: number, max: number): string {
  return max >= 10_000 ? value.toLocaleString('en-GB', { notation: 'compact' }) : formatNumber(value);
}

function barPath(x: number, y: number, width: number, height: number): string {
  const r = Math.min(4, width / 2, height);
  return `M${x} ${y + height}v${-(height - r)}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}v${height - r}z`;
}

export function Chart({ kind, label, field, days, average, target, maxGap, dots = false, selected, onPick, pickHint }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const isHistogram = kind === 'histogram';
  const unit = unitOf(field);
  const values = days.map((d) => d.value);
  // Too narrow for a bar per day: show a bar per week instead.
  const weekly = kind === 'bars' && width > 0 && (width - 40) / days.length < 5;

  const marks = useMemo<Mark[]>(() => {
    if (isHistogram) {
      const whole = field.type === 'scale';
      const bins = histogram(values.filter((v) => v !== null), whole);
      return bins.map((bin, i) => ({
        start: i / bins.length,
        size: 1 / bins.length,
        value: bin.count,
        heading: whole ? `Score ${bin.from}` : `${formatNumber(bin.from)} to under ${formatNumber(bin.to)} ${unit}`,
        reading: `${bin.count} ${bin.count === 1 ? 'day' : 'days'}`,
        notes: [],
        day: null,
      }));
    }
    const span = weekly ? 7 : 1;
    return Array.from({ length: Math.ceil(days.length / span) }, (_, i) => {
      // Weeks count back from the last day, so only the oldest one can be short.
      const end = days.length - (Math.ceil(days.length / span) - 1 - i) * span;
      const from = Math.max(0, end - span);
      const slice = days.slice(from, end);
      const value = mean(slice.map((d) => d.value));
      const avg = average?.[end - 1] ?? null;
      const logged = slice.filter((d) => d.value !== null).length;
      const notes: string[] = [];
      if (weekly && value !== null) notes.push(`Average of ${logged} logged ${logged === 1 ? 'day' : 'days'}`);
      if (slice.some((d) => d.estimated)) notes.push(weekly ? 'Includes estimates' : 'Estimated');
      if (avg !== null) notes.push(`7-day average ${formatAverage(avg)}`);
      const hint = pickHint
        ? pickHint(value !== null)
        : weekly ? 'Click to edit a day' : value === null ? 'Click to add a value' : 'Click to change';
      if (hint) notes.push(hint);
      return {
        start: from / days.length,
        size: slice.length / days.length,
        value,
        heading: weekly
          ? `${formatDate(slice[0]!.date)} to ${formatDate(slice.at(-1)!.date)}`
          : formatDate(slice[0]!.date, true),
        reading: value === null ? 'Not logged' : `${weekly ? formatAverage(value) : formatNumber(value)} ${unit}`,
        notes,
        day: end - 1,
      };
    });
  }, [days, average, isHistogram, weekly, field, unit, pickHint]);

  const shownTarget = isHistogram ? null : target;
  const plotted = [...marks.map((m) => m.value), ...(isHistogram ? [] : (average ?? [])), shownTarget].filter((v) => v !== null);
  // Bars must start at zero or their lengths mislead. Lines and dots may zoom in.
  const fromZero = kind === 'bars' || isHistogram;
  const ticks =
    field.type === 'scale' && !isHistogram
      ? Array.from({ length: (field.max ?? 5) + (fromZero ? 1 : 0) }, (_, i) => i + (fromZero ? 0 : 1))
      : niceTicks(fromZero ? 0 : Math.min(...plotted), Math.max(...plotted), 4, isHistogram ? 1 : 0);
  const low = ticks[0]!;
  const high = ticks.at(-1)!;

  const tickLabels = ticks.map((t) => axisLabel(t, high));
  const left = Math.max(...tickLabels.map((t) => t.length)) * 7 + 8;
  const plotWidth = Math.max(0, width - left - RIGHT);
  const x = (fraction: number) => left + fraction * plotWidth;
  const y = (value: number) => TOP + PLOT - ((value - low) / (high - low)) * PLOT;
  const dayX = (i: number) => x((i + 0.5) / days.length);
  const toLine = (points: (number | null)[]) =>
    segments(points, maxGap)
      .filter((run) => run.length > 1)
      .map((run) => `M${run.map((i) => `${dayX(i)} ${y(points[i]!)}`).join('L')}`)
      .join('');

  // Dates, or the bin edges, spaced so they can't collide.
  const slots = isHistogram ? marks.length : days.length;
  const every = Math.max(1, Math.ceil(slots / Math.max(1, Math.floor(plotWidth / 58))));
  const xLabels = Array.from({ length: slots }, (_, i) => i).filter((i) => (slots - 1 - i) % every === 0);
  const bins = isHistogram ? histogram(values.filter((v) => v !== null), field.type === 'scale') : [];

  function pick(event: PointerEvent<SVGSVGElement>) {
    const fraction = (event.clientX - event.currentTarget.getBoundingClientRect().left - left) / plotWidth;
    const index = marks.findIndex((m) => fraction < m.start + m.size);
    setActive(index === -1 ? marks.length - 1 : index);
  }

  function pickDay(event: MouseEvent<SVGSVGElement>) {
    if (isHistogram) return;
    const fraction = (event.clientX - event.currentTarget.getBoundingClientRect().left - left) / plotWidth;
    const day = Math.min(days.length - 1, Math.max(0, Math.floor(fraction * days.length)));
    onPick(days[day]!.date, dayX(day));
  }

  function onKeyDown(event: KeyboardEvent) {
    const last = marks.length - 1;
    const moves: Record<string, number> = {
      ArrowLeft: Math.max(0, (active ?? last + 1) - 1),
      ArrowRight: Math.min(last, (active ?? last - 1) + 1),
      Home: 0,
      End: last,
    };
    const day = active === null ? null : (marks[active]?.day ?? null);
    if (event.key === 'Enter' && day !== null) {
      event.preventDefault();
      onPick(days[day]!.date, dayX(day));
    } else if (event.key === 'Escape') setActive(null);
    else if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key]!);
    }
  }

  const current = active === null ? null : (marks[active] ?? null);
  const currentX = current ? x(current.start + current.size / 2) : 0;
  const targetText = shownTarget === null ? '' : `Target ${formatNumber(shownTarget)}`;
  const targetWidth = targetText.length * 6.5;
  const faint = average !== null && !isHistogram;
  const runs = segments(values, maxGap);
  const selectedDay = isHistogram ? -1 : days.findIndex((d) => d.date === selected);

  return (
    <div
      ref={box}
      className="chart"
      role="group"
      tabIndex={0}
      aria-label={`${label} chart. Use the left and right arrow keys to read values${isHistogram ? '' : `, and Enter to ${pickHint ? 'open' : 'change'} one`}.`}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
    >
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          aria-hidden="true"
          className={isHistogram ? undefined : 'pickable'}
          onClick={pickDay}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((tick, i) => (
            <g key={tick}>
              <line className={i === 0 ? 'baseline' : 'gridline'} x1={left} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
              <text x={left - 8} y={y(tick)} dy="0.32em" textAnchor="end">{tickLabels[i]}</text>
            </g>
          ))}
          {xLabels.map((i) => (
            <text key={i} x={x((i + 0.5) / slots)} y={HEIGHT - 6} textAnchor="middle">
              {isHistogram ? formatNumber(bins[i]!.from) : formatDate(days[i]!.date)}
            </text>
          ))}

          {(kind === 'bars' || isHistogram) &&
            marks.map((mark, i) => {
              if (!mark.value) return null;
              const slot = mark.size * plotWidth;
              const barWidth = Math.max(1, isHistogram ? slot - 2 : Math.min(24, slot - 2));
              const top = y(mark.value);
              return (
                <path
                  key={i}
                  className={`mark-fill${faint ? ' faint' : ''}${i === active ? ' active' : ''}`}
                  d={barPath(x(mark.start) + (slot - barWidth) / 2, top, barWidth, TOP + PLOT - top)}
                />
              );
            })}

          {shownTarget !== null && (
            <>
              <line className="target" x1={left} x2={width - RIGHT} y1={y(shownTarget)} y2={y(shownTarget)} />
              {/* Named above the plot, where it can't cover any data. */}
              <line className="target" x1={width - RIGHT - targetWidth - 22} x2={width - RIGHT - targetWidth} y1={7} y2={7} />
              <text x={width - RIGHT} y={11} textAnchor="end">{targetText}</text>
            </>
          )}

          {selectedDay >= 0 && (
            <line className="selected-day" x1={dayX(selectedDay)} x2={dayX(selectedDay)} y1={TOP} y2={TOP + PLOT} />
          )}
          {current && !fromZero && <line className="crosshair" x1={currentX} x2={currentX} y1={TOP} y2={TOP + PLOT} />}

          {kind === 'line' && <path className={`mark-line${faint ? ' faint' : ''}`} d={toLine(values)} />}
          {kind === 'dots' &&
            values.map((v, i) =>
              v === null ? null : (
                <circle key={i} className={`mark-dot${faint ? ' faint' : ''}`} cx={dayX(i)} cy={y(v)} r={plotWidth / days.length < 7 ? 2.5 : 4} />
              ),
            )}
          {kind === 'line' && dots &&
            values.map((v, i) => v !== null && <circle key={i} className="mark-dot" cx={dayX(i)} cy={y(v)} r={4} />)}
          {/* A day with no neighbours has no line, so it needs a dot to be seen. */}
          {kind === 'line' && !dots &&
            runs
              .filter((run) => run.length === 1)
              .map(([i]) => <circle key={i} className="mark-dot" cx={dayX(i!)} cy={y(values[i!]!)} r={4} />)}
          {faint && <path className="mark-line" d={toLine(average)} />}
          {current && current.value !== null && !fromZero && (
            <circle className="mark-dot active" cx={currentX} cy={y(current.value)} r={5} />
          )}
        </svg>
      )}
      <div
        className="tooltip"
        role="status"
        hidden={!current}
        style={currentX > width / 2 ? { right: width - currentX + 10 } : { left: currentX + 10 }}
      >
        {current && (
          <>
            <strong>{current.reading}</strong>
            <span>{current.heading}</span>
            {current.notes.map((note) => <span key={note}>{note}</span>)}
          </>
        )}
      </div>
    </div>
  );
}
