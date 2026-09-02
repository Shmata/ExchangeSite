import { toSqlDate, fromDateTimeLocalValue } from './format.js';

export const RANGES = {
  day: { label: '۲۴ ساعت', hours: 24 },
  week: { label: '۷ روز', hours: 24 * 7 },
  month: { label: '۳۰ روز', hours: 24 * 30 },
  quarter: { label: '۳ ماه', hours: 24 * 90 },
  year: { label: '۱ سال', hours: 24 * 365 },
};

/**
 * Resolves a chart/report range request into SQL datetime bounds.
 * `custom` uses the `from`/`to` values coming from date inputs (Tehran time).
 */
export function resolveRange({ range = 'week', from = '', to = '' } = {}) {
  if (range === 'custom' && (from || to)) {
    const fromSql = from ? fromDateTimeLocalValue(from.length <= 10 ? `${from}T00:00` : from) : null;
    const toSql = to ? fromDateTimeLocalValue(to.length <= 10 ? `${to}T23:59` : to) : null;
    return { range: 'custom', from: fromSql, to: toSql, label: 'بازه دلخواه' };
  }
  const preset = RANGES[range] ?? RANGES.week;
  return {
    range: RANGES[range] ? range : 'week',
    from: toSqlDate(new Date(Date.now() - preset.hours * 3600 * 1000)),
    to: null,
    label: preset.label,
  };
}
