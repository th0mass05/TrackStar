import type { ReactNode } from 'react';
import type { ChartKind } from './boxes.ts';

const shapes: Record<ChartKind, ReactNode> = {
  line: <path d="M3 17l5-6 4 3 9-9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  dots: (
    <g fill="currentColor">
      <circle cx="4" cy="16" r="2" /><circle cx="9.5" cy="10" r="2" /><circle cx="15" cy="13" r="2" /><circle cx="20" cy="6" r="2" />
    </g>
  ),
  bars: <path d="M3 20v-7h3v7zM8 20V8h3v12zM13 20v-9h3v9zM18 20V5h3v15z" fill="currentColor" />,
  histogram: <path d="M2 20v-4h4v4zM7 20v-9h4v9zM12 20V5h4v15zM17 20v-7h4v7z" fill="currentColor" />,
  number: (
    <path d="M5 8l3-2v12M13 8.500a3 3 0 1 1 5.300 2L13 18h6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  ),
};

export function ChartIcon({ kind, size = 24 }: { kind: ChartKind; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">{shapes[kind]}</svg>;
}
