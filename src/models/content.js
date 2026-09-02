import db from '../db/index.js';

/**
 * Editable site content. Every key is rendered as an escaped string in the
 * templates; `textarea` fields keep line breaks only.
 */
export const SETTING_DEFINITIONS = [
  { key: 'site_title', group: 'general', label: 'نام سایت', type: 'text', default: 'صرافی میرداماد' },
  { key: 'site_title_en', group: 'general', label: 'نام انگلیسی سایت', type: 'text', default: 'Mirdamad Exchange' },
  { key: 'site_tagline', group: 'general', label: 'شعار سایت', type: 'text', default: 'مرجع نرخ ارز و سکه' },
  { key: 'hero_title', group: 'home', label: 'عنوان بخش اصلی', type: 'text', default: 'نرخ لحظه‌ای ارز و سکه، شفاف و قابل اعتماد' },
  {
    key: 'hero_subtitle',
    group: 'home',
    label: 'توضیح بخش اصلی',
    type: 'textarea',
    default:
      'صرافی میرداماد با بیش از دو دهه تجربه، نرخ‌های اعلامی خود را به صورت شفاف در اختیار مشتریان قرار می‌دهد. نرخ‌ها توسط کارشناسان صرافی بروزرسانی می‌شود.',
  },
  {
    key: 'rates_disclaimer',
    group: 'home',
    label: 'سلب مسئولیت نرخ‌ها',
    type: 'textarea',
    default:
      'نرخ‌های نمایش داده شده صرفاً جنبه اطلاع‌رسانی دارد، توسط کارشناسان صرافی به صورت دستی بروزرسانی می‌شود و نرخ لحظه‌ای یا رسمی محسوب نمی‌شود. نرخ نهایی معامله در زمان مراجعه حضوری اعلام می‌گردد.',
  },
  {
    key: 'about_text',
    group: 'home',
    label: 'درباره ما',
    type: 'textarea',
    default:
      'صرافی میرداماد فعالیت خود را با هدف ارائه خدمات شفاف و سریع در حوزه اطلاع‌رسانی نرخ ارز و سکه آغاز کرده است. تیم ما هر روز نرخ‌های اعلامی را بررسی و بروزرسانی می‌کند.',
  },
  { key: 'phone_primary', group: 'contact', label: 'تلفن اصلی', type: 'text', default: '۰۲۱-۰۰۰۰۰۰۰۰' },
  { key: 'phone_secondary', group: 'contact', label: 'تلفن دوم', type: 'text', default: '' },
  { key: 'mobile', group: 'contact', label: 'همراه / واتس‌اپ', type: 'text', default: '' },
  { key: 'email', group: 'contact', label: 'ایمیل', type: 'text', default: 'info@example.com' },
  { key: 'address', group: 'contact', label: 'نشانی', type: 'textarea', default: 'تهران، خیابان میرداماد، پلاک —' },
  {
    key: 'working_hours',
    group: 'contact',
    label: 'ساعات کاری',
    type: 'textarea',
    default: 'شنبه تا چهارشنبه: ۹:۰۰ تا ۱۷:۰۰\nپنجشنبه: ۹:۰۰ تا ۱۳:۰۰\nجمعه: تعطیل',
  },
  { key: 'map_url', group: 'contact', label: 'لینک نقشه', type: 'text', default: '' },
  { key: 'telegram_url', group: 'social', label: 'تلگرام', type: 'text', default: '' },
  { key: 'instagram_url', group: 'social', label: 'اینستاگرام', type: 'text', default: '' },
  { key: 'whatsapp_url', group: 'social', label: 'واتس‌اپ', type: 'text', default: '' },
  { key: 'linkedin_url', group: 'social', label: 'لینکدین', type: 'text', default: '' },
  {
    key: 'buy_instructions',
    group: 'guide',
    label: 'راهنمای خرید',
    type: 'textarea',
    default:
      'برای خرید ارز، ابتدا نرخ اعلامی «فروش» را در جدول نرخ‌ها بررسی کنید، سپس با شماره تماس صرافی هماهنگ نمایید و در ساعات کاری به صورت حضوری مراجعه کنید.',
  },
  {
    key: 'sell_instructions',
    group: 'guide',
    label: 'راهنمای فروش',
    type: 'textarea',
    default:
      'برای فروش ارز، نرخ اعلامی «خرید» ملاک محاسبه است. لطفاً پیش از مراجعه، نرخ روز را از طریق تماس تلفنی تأیید کنید.',
  },
  { key: 'footer_note', group: 'general', label: 'یادداشت پاورقی', type: 'textarea', default: 'تمامی حقوق این وب‌سایت متعلق به صرافی میرداماد است.' },
];

const DEFAULTS = Object.fromEntries(SETTING_DEFINITIONS.map((d) => [d.key, d.default]));

export function getSettings() {
  const rows = db.prepare('SELECT key, value FROM site_settings').all();
  const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { ...DEFAULTS, ...stored };
}

export function saveSettings(values, userId = null) {
  const upsert = db.prepare(
    `INSERT INTO site_settings (key, value, group_name, updated_at, updated_by)
     VALUES (@key, @value, @group_name, datetime('now'), @user_id)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = datetime('now'), updated_by = excluded.updated_by`,
  );
  db.transaction(() => {
    for (const definition of SETTING_DEFINITIONS) {
      if (!Object.hasOwn(values, definition.key)) continue;
      upsert.run({
        key: definition.key,
        value: String(values[definition.key] ?? '').slice(0, 4000),
        group_name: definition.group,
        user_id: userId,
      });
    }
  })();
  return getSettings();
}

// --- FAQs -----------------------------------------------------------------

export function listFaqs({ activeOnly = false } = {}) {
  return db
    .prepare(
      `SELECT * FROM faqs ${activeOnly ? 'WHERE is_active = 1' : ''} ORDER BY display_order ASC, id ASC`,
    )
    .all();
}

export function getFaq(id) {
  return db.prepare('SELECT * FROM faqs WHERE id = ?').get(id) ?? null;
}

export function createFaq(data, userId = null) {
  const info = db
    .prepare(
      `INSERT INTO faqs (question, answer, display_order, is_active, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(data.question, data.answer, data.display_order ?? 0, data.is_active ? 1 : 0, userId, userId);
  return getFaq(info.lastInsertRowid);
}

export function updateFaq(id, data, userId = null) {
  db.prepare(
    `UPDATE faqs SET question = ?, answer = ?, display_order = ?, is_active = ?,
       updated_at = datetime('now'), updated_by = ? WHERE id = ?`,
  ).run(data.question, data.answer, data.display_order ?? 0, data.is_active ? 1 : 0, userId, id);
  return getFaq(id);
}

export function deleteFaq(id) {
  return db.prepare('DELETE FROM faqs WHERE id = ?').run(id).changes > 0;
}

// --- Announcements --------------------------------------------------------

export function listAnnouncements({ activeOnly = false, visibleNow = false } = {}) {
  const where = [];
  if (activeOnly) where.push('is_active = 1');
  if (visibleNow) {
    where.push("(starts_at IS NULL OR starts_at <= datetime('now'))");
    where.push("(ends_at IS NULL OR ends_at >= datetime('now'))");
  }
  return db
    .prepare(
      `SELECT * FROM announcements ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY display_order ASC, id DESC`,
    )
    .all();
}

export function getAnnouncement(id) {
  return db.prepare('SELECT * FROM announcements WHERE id = ?').get(id) ?? null;
}

export function createAnnouncement(data, userId = null) {
  const info = db
    .prepare(
      `INSERT INTO announcements (title, body, level, starts_at, ends_at, display_order, is_active, created_by, updated_by)
       VALUES (@title, @body, @level, @starts_at, @ends_at, @display_order, @is_active, @user_id, @user_id)`,
    )
    .run({
      title: data.title,
      body: data.body ?? '',
      level: data.level ?? 'info',
      starts_at: data.starts_at ?? null,
      ends_at: data.ends_at ?? null,
      display_order: data.display_order ?? 0,
      is_active: data.is_active ? 1 : 0,
      user_id: userId,
    });
  return getAnnouncement(info.lastInsertRowid);
}

export function updateAnnouncement(id, data, userId = null) {
  db.prepare(
    `UPDATE announcements SET title = @title, body = @body, level = @level, starts_at = @starts_at,
       ends_at = @ends_at, display_order = @display_order, is_active = @is_active,
       updated_at = datetime('now'), updated_by = @user_id WHERE id = @id`,
  ).run({
    id,
    title: data.title,
    body: data.body ?? '',
    level: data.level ?? 'info',
    starts_at: data.starts_at ?? null,
    ends_at: data.ends_at ?? null,
    display_order: data.display_order ?? 0,
    is_active: data.is_active ? 1 : 0,
    user_id: userId,
  });
  return getAnnouncement(id);
}

export function deleteAnnouncement(id) {
  return db.prepare('DELETE FROM announcements WHERE id = ?').run(id).changes > 0;
}
