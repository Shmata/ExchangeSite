const TEHRAN_TZ = 'Asia/Tehran';
const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** Converts a UTC SQLite datetime string (`YYYY-MM-DD HH:MM:SS`) into a Date. */
export function parseSqlDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const text = String(value).trim();
  const iso = text.includes('T') ? text : `${text.replace(' ', 'T')}Z`;
  const date = new Date(iso.endsWith('Z') || /[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Formats a Date as a UTC SQLite datetime string. */
export function toSqlDate(date = new Date()) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

/** Converts latin digits in a string to Persian digits. */
export function toPersianDigits(value) {
  return String(value ?? '').replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

/** Converts Persian/Arabic digits and separators to latin equivalents. */
export function toLatinDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٫/g, '.')
    .replace(/،/g, ',');
}

/** Groups a number with thousands separators and Persian digits. */
export function formatNumber(value, { persian = true, decimals = 0 } = {}) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return persian ? '—' : '-';
  const text = numeric.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
  // Persian output uses the Arabic thousands separator (٬) and decimal mark (٫).
  return persian ? toPersianDigits(text).replace(/,/g, '٬').replace(/\./g, '٫') : text;
}

/** Formats a Toman amount, e.g. «۲۱۰٬۰۰۰ تومان». */
export function formatToman(value, { unit = 'تومان', persian = true, decimals = 0 } = {}) {
  if (value === null || value === undefined || value === '') return '—';
  const amount = formatNumber(value, { persian, decimals });
  return unit ? `${amount} ${unit}` : amount;
}

const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {
  timeZone: TEHRAN_TZ,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});
const dateTimeFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {
  timeZone: TEHRAN_TZ,
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const timeFormatter = new Intl.DateTimeFormat('fa-IR-u-nu-arabext', {
  timeZone: TEHRAN_TZ,
  hour: '2-digit',
  minute: '2-digit',
});
const shortDateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {
  timeZone: TEHRAN_TZ,
  year: '2-digit',
  month: '2-digit',
  day: '2-digit',
});

/** Jalali date, e.g. «۱۰ شهریور ۱۴۰۴». */
export function formatJalaliDate(value) {
  const date = parseSqlDate(value);
  return date ? dateFormatter.format(date) : '—';
}

/** Jalali date + Tehran local time. */
export function formatJalaliDateTime(value) {
  const date = parseSqlDate(value);
  return date ? dateTimeFormatter.format(date).replace('،', ' -') : '—';
}

export function formatTime(value) {
  const date = parseSqlDate(value);
  return date ? timeFormatter.format(date) : '—';
}

export function formatShortJalali(value) {
  const date = parseSqlDate(value);
  return date ? shortDateFormatter.format(date) : '—';
}

/** Relative wording such as «۵ دقیقه پیش» used for the "last update" labels. */
export function formatRelative(value, now = new Date()) {
  const date = parseSqlDate(value);
  if (!date) return '—';
  const diffSeconds = Math.round((now.getTime() - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'لحظاتی پیش';
  const units = [
    [60, 'دقیقه'],
    [60, 'ساعت'],
    [24, 'روز'],
  ];
  let amount = diffSeconds;
  let label = 'ثانیه';
  for (const [factor, name] of units) {
    if (amount < factor) break;
    amount = Math.floor(amount / factor);
    label = name;
  }
  if (label === 'روز' && amount > 30) return formatJalaliDate(date);
  return `${toPersianDigits(amount)} ${label} پیش`;
}

/** Value for `datetime-local` inputs, rendered in Tehran local time. */
export function toDateTimeLocalValue(value) {
  const date = parseSqlDate(value) ?? new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TEHRAN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/**
 * Converts a `datetime-local` value entered in Tehran time to a UTC SQL string.
 * Iran no longer observes DST, so the fixed +03:30 offset is accurate.
 */
export function fromDateTimeLocalValue(value) {
  if (!value) return null;
  const date = new Date(`${String(value).trim().slice(0, 16)}:00+03:30`);
  return Number.isNaN(date.getTime()) ? null : toSqlDate(date);
}

export const TIMEZONE = TEHRAN_TZ;
