/**
 * Development sample data.
 *
 * Every row created here is flagged with `is_sample = 1` so it can be removed
 * with `npm run seed:reset` (or `node src/db/seed.js --purge`) before the site
 * is used with real production rates.
 */
import db from './index.js';
import { runMigrations } from './migrate.js';
import { createCurrency, getCurrencyByCode } from '../models/currencies.js';
import { createCoin, getCoinBySlug } from '../models/coins.js';
import { addPriceRecord } from '../models/priceHistory.js';
import { createFaq, createAnnouncement, listFaqs, listAnnouncements } from '../models/content.js';
import { toSqlDate } from '../utils/format.js';

const SAMPLE_CURRENCIES = [
  { code: 'USD', name_fa: 'دلار آمریکا', name_en: 'US Dollar', symbol: '$', country_fa: 'ایالات متحده', flag_emoji: '🇺🇸', buy_price: 205000, sell_price: 210000, transfer_price: 206000, display_order: 1 },
  { code: 'EUR', name_fa: 'یورو', name_en: 'Euro', symbol: '€', country_fa: 'اتحادیه اروپا', flag_emoji: '🇪🇺', buy_price: 222000, sell_price: 227500, transfer_price: 223500, display_order: 2 },
  { code: 'GBP', name_fa: 'پوند انگلیس', name_en: 'British Pound', symbol: '£', country_fa: 'بریتانیا', flag_emoji: '🇬🇧', buy_price: 258000, sell_price: 264000, transfer_price: 259500, display_order: 3 },
  { code: 'AED', name_fa: 'درهم امارات', name_en: 'UAE Dirham', symbol: 'د.إ', country_fa: 'امارات متحده عربی', flag_emoji: '🇦🇪', buy_price: 55800, sell_price: 57200, transfer_price: 56200, display_order: 4 },
  { code: 'TRY', name_fa: 'لیر ترکیه', name_en: 'Turkish Lira', symbol: '₺', country_fa: 'ترکیه', flag_emoji: '🇹🇷', buy_price: 5050, sell_price: 5250, transfer_price: 5120, display_order: 5 },
  { code: 'CAD', name_fa: 'دلار کانادا', name_en: 'Canadian Dollar', symbol: 'C$', country_fa: 'کانادا', flag_emoji: '🇨🇦', buy_price: 148500, sell_price: 152000, transfer_price: 149500, display_order: 6 },
  { code: 'CNY', name_fa: 'یوان چین', name_en: 'Chinese Yuan', symbol: '¥', country_fa: 'چین', flag_emoji: '🇨🇳', buy_price: 28400, sell_price: 29200, transfer_price: 28700, display_order: 7 },
];

const SAMPLE_COINS = [
  { name_fa: 'سکه بهار آزادی طرح قدیم', name_en: 'Bahar Azadi Coin (Old)', slug: 'bahar-azadi-old', buy_price: 42500000, sell_price: 43200000, display_order: 1, description: 'سکه تمام بهار آزادی ضرب پیش از سال ۱۳۵۸.' },
  { name_fa: 'سکه بهار آزادی طرح جدید', name_en: 'Bahar Azadi Coin (New)', slug: 'bahar-azadi-new', buy_price: 44100000, sell_price: 44900000, display_order: 2, description: 'سکه تمام بهار آزادی ضرب پس از سال ۱۳۵۸.' },
  { name_fa: 'نیم‌سکه بهار آزادی', name_en: 'Half Bahar Azadi Coin', slug: 'nim-sekke', buy_price: 24200000, sell_price: 24800000, display_order: 3, description: 'نیم‌سکه بهار آزادی.' },
  { name_fa: 'ربع‌سکه بهار آزادی', name_en: 'Quarter Bahar Azadi Coin', slug: 'rob-sekke', buy_price: 15300000, sell_price: 15800000, display_order: 4, description: 'ربع‌سکه بهار آزادی.' },
  { name_fa: 'سکه گرمی', name_en: 'One Gram Coin', slug: 'sekke-gerami', buy_price: 8100000, sell_price: 8400000, display_order: 5, description: 'سکه یک گرمی بانک مرکزی.' },
];

const SAMPLE_FAQS = [
  {
    question: 'نرخ‌های اعلامی هر چند وقت یک‌بار بروزرسانی می‌شود؟',
    answer: 'نرخ‌ها در ساعات کاری و متناسب با تغییرات بازار توسط کارشناسان صرافی به‌صورت دستی بروزرسانی می‌شود. زمان آخرین بروزرسانی کنار هر نرخ نمایش داده می‌شود.',
    display_order: 1,
  },
  {
    question: 'آیا نرخ‌های این سایت لحظه‌ای و رسمی هستند؟',
    answer: 'خیر. نرخ‌های این وب‌سایت اعلامی صرافی و صرفاً جهت اطلاع‌رسانی است و نرخ رسمی یا لحظه‌ای بازار محسوب نمی‌شود.',
    display_order: 2,
  },
  {
    question: 'تفاوت نرخ خرید، فروش و حواله چیست؟',
    answer: 'نرخ خرید، قیمتی است که صرافی ارز را از شما خریداری می‌کند؛ نرخ فروش قیمت فروش ارز به شماست و نرخ حواله مربوط به انتقال ارزی است که پس از هماهنگی حضوری انجام می‌شود.',
    display_order: 3,
  },
  {
    question: 'آیا امکان انجام معامله به‌صورت آنلاین وجود دارد؟',
    answer: 'خیر. در این وب‌سایت هیچ تراکنش مالی، پرداخت آنلاین یا انتقال وجهی انجام نمی‌شود و تمام معاملات صرفاً به‌صورت حضوری و مطابق مقررات انجام می‌گیرد.',
    display_order: 4,
  },
];

const HISTORY_DAYS = 30;

/** Deterministic PRNG so repeated seeding produces the same demo chart. */
function mulberry32(seed) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildHistory(kind, entity, priceTypes, seed) {
  const random = mulberry32(seed);
  const dayMs = 24 * 3600 * 1000;

  for (let day = HISTORY_DAYS; day >= 1; day -= 1) {
    // Two snapshots per day (morning and afternoon, Tehran time).
    for (const hourOffset of [6, 12]) {
      const recordedAt = toSqlDate(new Date(Date.now() - day * dayMs + hourOffset * 3600 * 1000));
      const drift = 1 + (random() - 0.48) * 0.035 - day * 0.0009;
      for (const priceType of priceTypes) {
        const base = entity[`${priceType}_price`];
        if (!base) continue;
        addPriceRecord(
          kind,
          {
            parent_id: entity.id,
            price_type: priceType,
            price: Math.max(1, Math.round((base * drift) / 100) * 100),
            recorded_at: recordedAt,
            note: 'داده نمونه توسعه',
            is_sample: 1,
          },
          null,
        );
      }
    }
  }

  // Final snapshot equal to the current published rate.
  for (const priceType of priceTypes) {
    addPriceRecord(
      kind,
      {
        parent_id: entity.id,
        price_type: priceType,
        price: entity[`${priceType}_price`],
        recorded_at: entity.rates_updated_at,
        note: 'نرخ فعلی',
        is_sample: 1,
      },
      null,
    );
  }
}

export function purgeSampleData() {
  const remove = db.transaction(() => {
    db.prepare('DELETE FROM currency_price_history WHERE is_sample = 1').run();
    db.prepare('DELETE FROM coin_price_history WHERE is_sample = 1').run();
    db.prepare('DELETE FROM currencies WHERE is_sample = 1').run();
    db.prepare('DELETE FROM coins WHERE is_sample = 1').run();
  });
  remove();
}

export function seedSampleData({ silent = false } = {}) {
  const log = (message) => {
    if (!silent) console.log(message);
  };

  db.transaction(() => {
    SAMPLE_CURRENCIES.forEach((definition, index) => {
      if (getCurrencyByCode(definition.code)) {
        log(`• ارز ${definition.code} از قبل وجود دارد؛ رد شد.`);
        return;
      }
      const currency = createCurrency({ ...definition, is_active: true, is_sample: true }, null);
      buildHistory('currency', currency, ['buy', 'sell', 'transfer'], 1000 + index);
      log(`✔ ارز نمونه ${definition.code} ثبت شد.`);
    });

    SAMPLE_COINS.forEach((definition, index) => {
      if (getCoinBySlug(definition.slug)) {
        log(`• سکه ${definition.name_fa} از قبل وجود دارد؛ رد شد.`);
        return;
      }
      const coin = createCoin({ ...definition, is_active: true, is_sample: true }, null);
      buildHistory('coin', coin, ['buy', 'sell'], 2000 + index);
      log(`✔ سکه نمونه ${definition.name_fa} ثبت شد.`);
    });

    if (listFaqs().length === 0) {
      SAMPLE_FAQS.forEach((faq) => createFaq({ ...faq, is_active: true }, null));
      log('✔ پرسش‌های متداول نمونه ثبت شد.');
    }

    if (listAnnouncements().length === 0) {
      createAnnouncement(
        {
          title: 'ساعات کاری صرافی',
          body: 'نرخ‌ها در ساعات کاری بروزرسانی می‌شود. برای دریافت نرخ نهایی، پیش از مراجعه تماس بگیرید.',
          level: 'info',
          display_order: 1,
          is_active: true,
        },
        null,
      );
      log('✔ اطلاعیه نمونه ثبت شد.');
    }
  })();
}

const isCli = process.argv[1]?.endsWith('seed.js');
if (isCli) {
  runMigrations({ silent: true });
  const args = new Set(process.argv.slice(2));

  if (args.has('--reset') || args.has('--purge')) {
    purgeSampleData();
    console.log('✔ داده‌های نمونه قبلی حذف شد.');
  }
  if (!args.has('--purge')) {
    seedSampleData();
    console.log('\n✔ داده‌های نمونه آماده است. برای ساخت حساب مدیر: npm run create-admin');
  }
}
