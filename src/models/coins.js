import db from '../db/index.js';
import { uniqueSlug } from '../utils/slug.js';

const SORTABLE = {
  order: 'display_order',
  name: 'name_fa',
  buy: 'buy_price',
  sell: 'sell_price',
  updated: 'rates_updated_at',
};

const COLUMNS = `id, slug, name_fa, name_en, description, image_path, unit_label, buy_price,
  sell_price, display_order, is_active, is_sample, rates_updated_at, created_at, updated_at,
  created_by, updated_by`;

export function listCoins({ activeOnly = false, search = '', sort = 'order', dir = 'asc' } = {}) {
  const column = SORTABLE[sort] ?? SORTABLE.order;
  const direction = String(dir).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  const where = [];
  const params = {};
  if (activeOnly) where.push('is_active = 1');
  if (search) {
    where.push('(name_fa LIKE :q OR name_en LIKE :q)');
    params.q = `%${search}%`;
  }
  return db
    .prepare(
      `SELECT ${COLUMNS} FROM coins
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY ${column} ${direction}, display_order ASC, id ASC`,
    )
    .all(params);
}

export function getCoinById(id) {
  return db.prepare(`SELECT ${COLUMNS} FROM coins WHERE id = ?`).get(id) ?? null;
}

export function getCoinBySlug(slug) {
  return db.prepare(`SELECT ${COLUMNS} FROM coins WHERE slug = ?`).get(slug) ?? null;
}

export function coinSlugExists(slug, exceptId = null) {
  return Boolean(db.prepare('SELECT id FROM coins WHERE slug = ? AND id IS NOT ?').get(slug, exceptId));
}

export function createCoin(data, userId = null) {
  const slug = uniqueSlug(data.slug || data.name_en || data.name_fa, (s) => coinSlugExists(s));
  const info = db
    .prepare(
      `INSERT INTO coins (slug, name_fa, name_en, description, image_path, unit_label, buy_price,
        sell_price, display_order, is_active, is_sample, rates_updated_at, created_by, updated_by)
       VALUES (@slug, @name_fa, @name_en, @description, @image_path, @unit_label, @buy_price,
        @sell_price, @display_order, @is_active, @is_sample, datetime('now'), @user_id, @user_id)`,
    )
    .run({
      slug,
      name_fa: data.name_fa,
      name_en: data.name_en ?? '',
      description: data.description ?? '',
      image_path: data.image_path ?? null,
      unit_label: data.unit_label || 'تومان',
      buy_price: data.buy_price ?? 0,
      sell_price: data.sell_price ?? 0,
      display_order: data.display_order ?? 0,
      is_active: data.is_active ? 1 : 0,
      is_sample: data.is_sample ? 1 : 0,
      user_id: userId,
    });
  return getCoinById(info.lastInsertRowid);
}

export function updateCoin(id, data, userId = null) {
  const current = getCoinById(id);
  if (!current) return null;

  const slug =
    data.slug && data.slug !== current.slug ? uniqueSlug(data.slug, (s) => coinSlugExists(s, id)) : current.slug;
  const pricesChanged =
    Number(data.buy_price) !== current.buy_price || Number(data.sell_price) !== current.sell_price;

  db.prepare(
    `UPDATE coins SET
       slug = @slug, name_fa = @name_fa, name_en = @name_en, description = @description,
       image_path = @image_path, unit_label = @unit_label, buy_price = @buy_price,
       sell_price = @sell_price, display_order = @display_order, is_active = @is_active,
       rates_updated_at = CASE WHEN @prices_changed = 1 THEN datetime('now') ELSE rates_updated_at END,
       updated_at = datetime('now'), updated_by = @user_id
     WHERE id = @id`,
  ).run({
    id,
    slug,
    name_fa: data.name_fa,
    name_en: data.name_en ?? '',
    description: data.description ?? '',
    image_path: data.image_path === undefined ? current.image_path : data.image_path,
    unit_label: data.unit_label || 'تومان',
    buy_price: data.buy_price ?? 0,
    sell_price: data.sell_price ?? 0,
    display_order: data.display_order ?? 0,
    is_active: data.is_active ? 1 : 0,
    prices_changed: pricesChanged ? 1 : 0,
    user_id: userId,
  });

  return { coin: getCoinById(id), pricesChanged };
}

export function setCoinActive(id, isActive, userId = null) {
  db.prepare(`UPDATE coins SET is_active = ?, updated_at = datetime('now'), updated_by = ? WHERE id = ?`).run(
    isActive ? 1 : 0,
    userId,
    id,
  );
  return getCoinById(id);
}

export function deleteCoin(id) {
  return db.prepare('DELETE FROM coins WHERE id = ?').run(id).changes > 0;
}

export function countCoins() {
  return db.prepare('SELECT COUNT(*) AS total, SUM(is_active) AS active FROM coins').get();
}
