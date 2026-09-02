import { Router } from 'express';
import { listCurrencies, getCurrencyBySlug } from '../models/currencies.js';
import { listCoins, getCoinBySlug } from '../models/coins.js';
import { getPriceSeries } from '../models/priceHistory.js';
import { convert } from '../services/converter.js';
import { convertSchema, validate } from '../validation/schemas.js';
import { resolveRange } from '../utils/range.js';

const router = Router();

const publicCurrency = (c) => ({
  code: c.code,
  slug: c.slug,
  name_fa: c.name_fa,
  name_en: c.name_en,
  symbol: c.symbol,
  country: c.country_fa,
  flag: c.flag_emoji,
  flag_image: c.flag_image,
  unit: c.unit_label,
  base_amount: c.base_amount,
  buy_price: c.buy_price,
  sell_price: c.sell_price,
  transfer_price: c.transfer_price,
  updated_at: c.rates_updated_at,
});

const publicCoin = (c) => ({
  slug: c.slug,
  name_fa: c.name_fa,
  name_en: c.name_en,
  unit: c.unit_label,
  buy_price: c.buy_price,
  sell_price: c.sell_price,
  updated_at: c.rates_updated_at,
});

router.get('/currencies', (req, res) => {
  const currencies = listCurrencies({
    activeOnly: true,
    search: String(req.query.q || '').slice(0, 50),
    sort: String(req.query.sort || 'order'),
    dir: String(req.query.dir || 'asc'),
  });
  res.json({ data: currencies.map(publicCurrency), disclaimer: 'نرخ‌ها اعلامی صرافی است و لحظه‌ای نیست.' });
});

router.get('/currencies/:slug/history', (req, res) => {
  const currency = getCurrencyBySlug(req.params.slug);
  if (!currency || !currency.is_active) return res.status(404).json({ error: 'not_found' });

  const range = resolveRange(req.query);
  const types = String(req.query.types || 'buy,sell,transfer')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  return res.json({
    currency: publicCurrency(currency),
    range: { key: range.range, from: range.from, to: range.to },
    series: getPriceSeries('currency', currency.id, { from: range.from, to: range.to, types }),
  });
});

router.get('/coins', (req, res) => {
  res.json({ data: listCoins({ activeOnly: true }).map(publicCoin) });
});

router.get('/coins/:slug/history', (req, res) => {
  const coin = getCoinBySlug(req.params.slug);
  if (!coin || !coin.is_active) return res.status(404).json({ error: 'not_found' });

  const range = resolveRange(req.query);
  const types = String(req.query.types || 'buy,sell')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  return res.json({
    coin: publicCoin(coin),
    range: { key: range.range, from: range.from, to: range.to },
    series: getPriceSeries('coin', coin.id, { from: range.from, to: range.to, types }),
  });
});

router.get('/convert', (req, res) => {
  const { data, errors } = validate(convertSchema, req.query);
  if (errors) return res.status(400).json({ error: 'invalid_input', fields: errors });

  const result = convert({ from: data.from, to: data.to, amount: data.amount, rateType: data.rate_type });
  if (!result.ok) return res.status(422).json({ error: result.message });

  return res.json({
    amount: result.amount,
    result: result.result,
    unit_rate: result.unitRate,
    rate_type: result.rateType,
    decimals: result.decimals,
    from: result.from.code,
    to: result.to.code,
    updated_at: result.updatedAt,
    disclaimer: 'محاسبه بر اساس نرخ‌های اعلامی صرافی است و قیمت نهایی معامله محسوب نمی‌شود.',
  });
});

export default router;
