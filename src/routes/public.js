import { Router } from 'express';
import { listCurrencies, getCurrencyBySlug } from '../models/currencies.js';
import { listCoins, getCoinBySlug } from '../models/coins.js';
import { attachTrends, getPriceSeries, listPriceRecords, PRICE_TYPE_LABELS } from '../models/priceHistory.js';
import { listFaqs, listAnnouncements } from '../models/content.js';
import { conversionOptions, convert } from '../services/converter.js';
import { RANGES, resolveRange } from '../utils/range.js';

const router = Router();

const activeCurrencies = () => attachTrends('currency', listCurrencies({ activeOnly: true }), { fields: ['buy', 'sell'] });
const activeCoins = () => attachTrends('coin', listCoins({ activeOnly: true }), { fields: ['buy', 'sell'] });

router.get('/', (req, res) => {
  const currencies = activeCurrencies();
  const coins = activeCoins();
  res.render('public/home', {
    title: 'صرافی میرداماد | نرخ ارز و سکه',
    metaDescription: 'نرخ اعلامی خرید، فروش و حواله ارزهای رایج و قیمت سکه در صرافی میرداماد.',
    currencies,
    featured: currencies.slice(0, 4),
    coins,
    announcements: listAnnouncements({ activeOnly: true, visibleNow: true }).slice(0, 3),
    faqs: listFaqs({ activeOnly: true }).slice(0, 4),
    options: conversionOptions(),
  });
});

router.get('/currencies', (req, res) => {
  res.render('public/currencies', {
    title: 'نرخ ارزها | صرافی میرداماد',
    metaDescription: 'جدول کامل نرخ خرید، فروش و حواله ارزها به همراه زمان آخرین بروزرسانی.',
    currencies: activeCurrencies(),
  });
});

router.get('/currencies/:slug', (req, res, next) => {
  const currency = getCurrencyBySlug(req.params.slug);
  if (!currency || !currency.is_active) return next();

  const range = resolveRange(req.query);
  const series = getPriceSeries('currency', currency.id, { from: range.from, to: range.to });
  const hasData = Object.values(series).some((points) => points.length > 0);

  return res.render('public/currency-detail', {
    title: `تاریخچه نرخ ${currency.name_fa} | صرافی میرداماد`,
    metaDescription: `نمودار و تاریخچه نرخ خرید، فروش و حواله ${currency.name_fa} در صرافی میرداماد.`,
    currency,
    series,
    hasData,
    records: listPriceRecords('currency', { parentId: currency.id, from: range.from, to: range.to, perPage: 20 }).rows,
    range,
    ranges: RANGES,
    priceTypeLabels: PRICE_TYPE_LABELS,
    chartEndpoint: `/api/currencies/${currency.slug}/history`,
  });
});

router.get('/coins', (req, res) => {
  res.render('public/coins', {
    title: 'نرخ سکه | صرافی میرداماد',
    metaDescription: 'قیمت خرید و فروش سکه بهار آزادی، نیم‌سکه، ربع‌سکه و سکه گرمی.',
    coins: activeCoins(),
  });
});

router.get('/coins/:slug', (req, res, next) => {
  const coin = getCoinBySlug(req.params.slug);
  if (!coin || !coin.is_active) return next();

  const range = resolveRange(req.query);
  const series = getPriceSeries('coin', coin.id, { from: range.from, to: range.to });
  const hasData = Object.values(series).some((points) => points.length > 0);

  return res.render('public/coin-detail', {
    title: `تاریخچه قیمت ${coin.name_fa} | صرافی میرداماد`,
    metaDescription: `نمودار و تاریخچه قیمت خرید و فروش ${coin.name_fa}.`,
    coin,
    series,
    hasData,
    records: listPriceRecords('coin', { parentId: coin.id, from: range.from, to: range.to, perPage: 20 }).rows,
    range,
    ranges: RANGES,
    priceTypeLabels: PRICE_TYPE_LABELS,
    chartEndpoint: `/api/coins/${coin.slug}/history`,
  });
});

router.get('/calculator', (req, res) => {
  const options = conversionOptions();
  const { from, to, amount, rate_type: rateType } = req.query;
  let result = null;

  if (from && to && amount) {
    const parsed = convert({
      from,
      to,
      amount: Number(String(amount).replace(/[,٬\s]/g, '')),
      rateType: ['buy', 'sell', 'transfer'].includes(rateType) ? rateType : 'sell',
    });
    result = parsed;
  }

  res.render('public/calculator', {
    title: 'ماشین حساب تبدیل ارز | صرافی میرداماد',
    metaDescription: 'محاسبه تبدیل ارز بر اساس نرخ‌های اعلامی صرافی میرداماد.',
    options,
    result,
    form: {
      from: from || 'USD',
      to: to || 'IRT',
      amount: amount || '',
      rate_type: rateType || 'sell',
    },
  });
});

router.get('/faq', (req, res) => {
  res.render('public/faq', {
    title: 'پرسش‌های متداول | صرافی میرداماد',
    metaDescription: 'پاسخ پرسش‌های پرتکرار درباره نرخ‌ها و خدمات صرافی میرداماد.',
    faqs: listFaqs({ activeOnly: true }),
  });
});

router.get('/guide', (req, res) => {
  res.render('public/guide', {
    title: 'راهنمای خرید و فروش | صرافی میرداماد',
    metaDescription: 'مراحل خرید و فروش ارز در صرافی میرداماد.',
  });
});

router.get('/contact', (req, res) => {
  res.render('public/contact', {
    title: 'تماس با ما | صرافی میرداماد',
    metaDescription: 'نشانی، تلفن و ساعات کاری صرافی میرداماد.',
    announcements: listAnnouncements({ activeOnly: true, visibleNow: true }),
  });
});

export default router;
