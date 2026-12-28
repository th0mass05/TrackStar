/** The maths behind the charts. A missing day is null throughout, never zero. */

export interface Day {
  date: string;
  value: number | null;
  estimated: boolean;
}

export function mean(values: (number | null)[]): number | null {
  const logged = values.filter((v) => v !== null);
  return logged.length ? logged.reduce((a, b) => a + b, 0) / logged.length : null;
}

/** Trailing 7-day average. Needs at least 3 logged days, so one entry can't pose as a trend. */
export function rollingAverage(days: Day[]): (number | null)[] {
  return days.map((_, i) => {
    const window = days.slice(Math.max(0, i - 6), i + 1).map((d) => d.value);
    return window.filter((v) => v !== null).length >= 3 ? mean(window) : null;
  });
}

/** Average of the last 7 days minus the 7 before. Null unless both weeks have 3 logged days. */
export function weeklyRate(days: Day[]): { change: number; percent: number } | null {
  const week = (from: number, to?: number) => {
    const values = days.slice(from, to).map((d) => d.value);
    return values.filter((v) => v !== null).length >= 3 ? mean(values) : null;
  };
  const current = week(-7);
  const previous = week(-14, -7);
  if (current === null || previous === null || previous === 0) return null;
  return { change: current - previous, percent: ((current - previous) / previous) * 100 };
}

/** Splits into runs of day indexes to join with a line, breaking where more than maxGap days are missing. */
export function segments(values: (number | null)[], maxGap: number): number[][] {
  const runs: number[][] = [];
  let last = -Infinity;
  values.forEach((value, i) => {
    if (value === null) return;
    if (i - last - 1 > maxGap) runs.push([]);
    runs.at(-1)!.push(i);
    last = i;
  });
  return runs;
}

function niceStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(rough));
  const factor = rough / power;
  return (factor <= 1 ? 1 : factor <= 2 ? 2 : factor <= 5 ? 5 : 10) * power;
}

const clean = (n: number) => Number(n.toPrecision(12));

/** Round axis values that enclose min and max. */
export function niceTicks(min: number, max: number, count = 4, minStep = 0): number[] {
  const span = max - min || Math.abs(max) * 0.02 || 1;
  const step = Math.max(niceStep(span / count), minStep);
  const first = Math.floor(clean(min / step));
  const last = Math.max(Math.ceil(clean(max / step)), first + 1);
  return Array.from({ length: last - first + 1 }, (_, i) => clean((first + i) * step));
}

export interface Bin {
  from: number;
  to: number;
  count: number;
}

/** Groups values into equal bins holding from <= value < to. With `whole`, one bin per whole number. */
export function histogram(values: number[], whole: boolean): Bin[] {
  if (!values.length) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = whole ? 1 : niceStep((max - min) / 8 || Math.abs(max) * 0.02 || 1);
  const first = Math.floor(clean(min / step));
  const last = Math.floor(clean(max / step));
  const bins = Array.from({ length: last - first + 1 }, (_, i) => ({
    from: clean((first + i) * step),
    to: clean((first + i + 1) * step),
    count: 0,
  }));
  for (const value of values) bins[Math.floor(clean(value / step)) - first]!.count += 1;
  return bins;
}
