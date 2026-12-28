import type { FieldDef } from '../../shared/module.ts';

export function formatNumber(value: number, decimals = 2): string {
  return value.toLocaleString('en-GB', { maximumFractionDigits: decimals });
}

/** Averages get one decimal, except large counts such as steps and kcal. */
export function formatAverage(value: number): string {
  return formatNumber(value, Math.abs(value) >= 1000 ? 0 : 1);
}

export function unitOf(field: FieldDef): string {
  return field.unit ?? (field.type === 'scale' ? `out of ${field.max ?? 5}` : '');
}
