import { getCurrencyByCode, listCurrencies } from '../models/currencies.js';

export const TOMAN_CODE = 'IRT';

export const TOMAN_OPTION = {
  code: TOMAN_CODE,
  name_fa: 'تومان ایران',
  name_en: 'Iranian Toman',
  flag_emoji: '🇮🇷',
  symbol: 'ت',
};

const perUnitRate = (currency, rateType) => {
  const price = Number(currency[`${rateType}_price`] ?? 0);
  const base = Number(currency.base_amount) || 1;
  return price > 0 ? price / base : 0;
};

/** Currencies selectable in the calculator (Toman first). */
export function conversionOptions() {
  return [TOMAN_OPTION, ...listCurrencies({ activeOnly: true })];
}

/**
 * Converts between an active currency and Toman (or between two currencies
 * using Toman as the pivot). Returns `{ ok: false, message }` when a rate is
 * missing so the caller can render a friendly error.
 */
export function convert({ from, to, amount, rateType = 'sell' }) {
  const fromCode = String(from).toUpperCase();
  const toCode = String(to).toUpperCase();

  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: 'مبلغ باید عددی بزرگ‌تر از صفر باشد.' };
  }
  if (fromCode === toCode) {
    return { ok: false, message: 'مبدأ و مقصد نمی‌توانند یکسان باشند.' };
  }

  const source = fromCode === TOMAN_CODE ? null : getCurrencyByCode(fromCode);
  const destination = toCode === TOMAN_CODE ? null : getCurrencyByCode(toCode);

  if (fromCode !== TOMAN_CODE && (!source || !source.is_active)) {
    return { ok: false, message: 'ارز مبدأ یافت نشد یا غیرفعال است.' };
  }
  if (toCode !== TOMAN_CODE && (!destination || !destination.is_active)) {
    return { ok: false, message: 'ارز مقصد یافت نشد یا غیرفعال است.' };
  }

  const sourceRate = source ? perUnitRate(source, rateType) : 1;
  const destinationRate = destination ? perUnitRate(destination, rateType) : 1;

  if (source && sourceRate <= 0) {
    return { ok: false, message: `نرخ «${rateLabel(rateType)}» برای ${source.name_fa} ثبت نشده است.` };
  }
  if (destination && destinationRate <= 0) {
    return { ok: false, message: `نرخ «${rateLabel(rateType)}» برای ${destination.name_fa} ثبت نشده است.` };
  }

  const result = (amount * sourceRate) / destinationRate;
  const unitRate = sourceRate / destinationRate;
  const updatedAt = [source?.rates_updated_at, destination?.rates_updated_at].filter(Boolean).sort().at(-1) ?? null;

  return {
    ok: true,
    amount,
    result,
    unitRate,
    rateType,
    decimals: toCode === TOMAN_CODE ? 0 : 4,
    from: source ?? TOMAN_OPTION,
    to: destination ?? TOMAN_OPTION,
    updatedAt,
  };
}

export function rateLabel(type) {
  return { buy: 'خرید', sell: 'فروش', transfer: 'حواله' }[type] ?? type;
}
