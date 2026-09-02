import db from '../db/index.js';
import { uniqueSlug } from '../utils/slug.js';

const SORTABLE = {
  order: 'display_order',
  name: 'name_fa',
  code: 'code',
  buy: 'buy_price',
  sell: 'sell_price',
  transfer: 'transfer_price',
  updated: 'rates_updated_at',
};

const COLUMNS = `id, code, slug, name_fa, name_en, symbol, country_fa, flag_emoji, flag_image,
  unit_label, base_amount, buy_price, sell_price, transfer_price, description, display_order,
  is_active, is_sample, rates_updated_at, created_at, updated_at, created_by, updated_by`;

export function listCurrencies({ activeOnly = false, search = '', sort = 'order', dir = 'asc', limit } = {}) {
  const column = SORTABLE[sort] ?? SORTABLE.order;
  const direction = String(dir).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  const where = [];
  const params = {};

  if (activeOnly) where.push('is_active = 1');
  if (search) {
    where.push('(name_fa LIKE :q OR name_en LIKE :q OR code LIKE :q OR country_fa LIKE :q)');
    params.q = `%${search}%`;
  }

  const sql = `SELECT ${COLUMNS} FROM currencies
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY ${column} ${direction}, display_order ASC, id ASC
    ${limit ? 'LIMIT :limit' : ''}`;
  if (limit) params.limit = limit;
  return db.prepare(sql).all(params);
}

export function getCurrencyById(id) {
  return db.prepare(`SELECT ${COLUMNS} FROM currencies WHERE id = ?`).get(id) ?? null;
}

export function getCurrencyBySlug(slug) {
  return db.prepare(`SELECT ${COLUMNS} FROM currencies WHERE slug = ?`).get(slug) ?? null;
}

export function getCurrencyByCode(code) {
  return db.prepare(`SELECT ${COLUMNS} FROM currencies WHERE upper(code) = upper(?)`).get(code) ?? null;
}

export function currencyCodeExists(code, exceptId = null) {
  const row = db
    .prepare('SELECT id FROM currencies WHERE upper(code) = upper(?) AND id IS NOT ?')
    .get(code, exceptId);
  return Boolean(row);
}

export function currencySlugExists(slug, exceptId = null) {
  const row = db.prepare('SELECT id FROM currencies WHERE slug = ? AND id IS NOT ?').get(slug, exceptId);
  return Boolean(row);
}

export function createCurrency(data, userId = null) {
  const slug = uniqueSlug(data.slug || data.name_en || data.code, (s) => currencySlugExists(s));
  const info = db
    .prepare(
      `INSERT INTO currencies (code, slug, name_fa, name_en, symbol, country_fa, flag_emoji, flag_image,
        unit_label, base_amount, buy_price, sell_price, transfer_price, description, display_order,
        is_active, is_sample, rates_updated_at, created_by, updated_by)
       VALUES (@code, @slug, @name_fa, @name_en, @symbol, @country_fa, @flag_emoji, @flag_image,
        @unit_label, @base_amount, @buy_price, @sell_price, @transfer_price, @description, @display_order,
        @is_active, @is_sample, datetime('now'), @user_id, @user_id)`,
    )
    .run({
      code: String(data.code).toUpperCase(),
      slug,
      name_fa: data.name_fa,
      name_en: data.name_en,
      symbol: data.symbol ?? '',
      country_fa: data.country_fa ?? '',
      flag_emoji: data.flag_emoji ?? '',
      flag_image: data.flag_image ?? null,
      unit_label: data.unit_label || 'تومان',
      base_amount: data.base_amount || 1,
      buy_price: data.buy_price ?? 0,
      sell_price: data.sell_price ?? 0,
      transfer_price: data.transfer_price ?? 0,
      description: data.description ?? '',
      display_order: data.display_order ?? 0,
      is_active: data.is_active ? 1 : 0,
      is_sample: data.is_sample ? 1 : 0,
      user_id: userId,
    });
  return getCurrencyById(info.lastInsertRowid);
}

export function updateCurrency(id, data, userId = null) {
  const current = getCurrencyById(id);
  if (!current) return null;

  const slug =
    data.slug && data.slug !== current.slug
      ? uniqueSlug(data.slug, (s) => currencySlugExists(s, id))
      : current.slug;

  const pricesChanged =
    Number(data.buy_price) !== current.buy_price ||
    Number(data.sell_price) !== current.sell_price ||
    Number(data.transfer_price) !== current.transfer_price;

  db.prepare(
    `UPDATE currencies SET
       code = @code, slug = @slug, name_fa = @name_fa, name_en = @name_en, symbol = @symbol,
       country_fa = @country_fa, flag_emoji = @flag_emoji, flag_image = @flag_image,
       unit_label = @unit_label, base_amount = @base_amount, buy_price = @buy_price,
       sell_price = @sell_price, transfer_price = @transfer_price, description = @description,
       display_order = @display_order, is_active = @is_active,
       rates_updated_at = CASE WHEN @prices_changed = 1 THEN datetime('now') ELSE rates_updated_at END,
       updated_at = datetime('now'), updated_by = @user_id
     WHERE id = @id`,
  ).run({
    id,
    code: String(data.code).toUpperCase(),
    slug,
    name_fa: data.name_fa,
    name_en: data.name_en,
    symbol: data.symbol ?? '',
    country_fa: data.country_fa ?? '',
    flag_emoji: data.flag_emoji ?? '',
    flag_image: data.flag_image === undefined ? current.flag_image : data.flag_image,
    unit_label: data.unit_label || 'تومان',
    base_amount: data.base_amount || 1,
    buy_price: data.buy_price ?? 0,
    sell_price: data.sell_price ?? 0,
    transfer_price: data.transfer_price ?? 0,
    description: data.description ?? '',
    display_order: data.display_order ?? 0,
    is_active: data.is_active ? 1 : 0,
    prices_changed: pricesChanged ? 1 : 0,
    user_id: userId,
  });

  return { currency: getCurrencyById(id), pricesChanged };
}

export function setCurrencyActive(id, isActive, userId = null) {
  db.prepare(
    `UPDATE currencies SET is_active = ?, updated_at = datetime('now'), updated_by = ? WHERE id = ?`,
  ).run(isActive ? 1 : 0, userId, id);
  return getCurrencyById(id);
}

export function deleteCurrency(id) {
  return db.prepare('DELETE FROM currencies WHERE id = ?').run(id).changes > 0;
}

export function countCurrencies() {
  return db
    .prepare('SELECT COUNT(*) AS total, SUM(is_active) AS active FROM currencies')
    .get();
}
