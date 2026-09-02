import db from '../db/index.js';
import { toSqlDate } from '../utils/format.js';

export const CURRENCY_PRICE_TYPES = ['buy', 'sell', 'transfer'];
export const COIN_PRICE_TYPES = ['buy', 'sell'];
export const PRICE_TYPE_LABELS = {
  buy: 'خرید',
  sell: 'فروش',
  transfer: 'حواله',
};

const TARGETS = {
  currency: { table: 'currency_price_history', fk: 'currency_id', parent: 'currencies', types: CURRENCY_PRICE_TYPES },
  coin: { table: 'coin_price_history', fk: 'coin_id', parent: 'coins', types: COIN_PRICE_TYPES },
};

const target = (kind) => {
  const found = TARGETS[kind];
  if (!found) throw new Error(`Unknown price-history target: ${kind}`);
  return found;
};

export function addPriceRecord(kind, data, userId = null) {
  const { table, fk } = target(kind);
  const info = db
    .prepare(
      `INSERT INTO ${table} (${fk}, price_type, price, recorded_at, note, is_sample, created_by, updated_by)
       VALUES (@parent_id, @price_type, @price, @recorded_at, @note, @is_sample, @user_id, @user_id)`,
    )
    .run({
      parent_id: data.parent_id,
      price_type: data.price_type,
      price: data.price,
      recorded_at: data.recorded_at || toSqlDate(),
      note: data.note ?? '',
      is_sample: data.is_sample ? 1 : 0,
      user_id: userId,
    });
  return getPriceRecord(kind, info.lastInsertRowid);
}

/** Stores a snapshot of the entity's current prices, used after a rate update. */
export function snapshotPrices(kind, entity, userId = null, recordedAt = null) {
  const { types } = target(kind);
  const at = recordedAt || toSqlDate();
  const insert = db.transaction(() => {
    for (const type of types) {
      addPriceRecord(
        kind,
        {
          parent_id: entity.id,
          price_type: type,
          price: entity[`${type}_price`] ?? 0,
          recorded_at: at,
          note: 'ثبت خودکار پس از بروزرسانی نرخ',
          is_sample: entity.is_sample,
        },
        userId,
      );
    }
  });
  insert();
}

export function getPriceRecord(kind, id) {
  const { table } = target(kind);
  return db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id) ?? null;
}

export function updatePriceRecord(kind, id, data, userId = null) {
  const { table } = target(kind);
  db.prepare(
    `UPDATE ${table} SET price_type = @price_type, price = @price, recorded_at = @recorded_at,
       note = @note, updated_at = datetime('now'), updated_by = @user_id
     WHERE id = @id`,
  ).run({
    id,
    price_type: data.price_type,
    price: data.price,
    recorded_at: data.recorded_at,
    note: data.note ?? '',
    user_id: userId,
  });
  return getPriceRecord(kind, id);
}

export function deletePriceRecord(kind, id) {
  const { table } = target(kind);
  return db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id).changes > 0;
}

export function listPriceRecords(kind, { parentId = null, priceType = '', from = '', to = '', page = 1, perPage = 25 } = {}) {
  const { table, fk, parent } = target(kind);
  const where = [];
  const params = {};

  if (parentId) {
    where.push(`h.${fk} = :parentId`);
    params.parentId = parentId;
  }
  if (priceType) {
    where.push('h.price_type = :priceType');
    params.priceType = priceType;
  }
  if (from) {
    where.push('h.recorded_at >= :from');
    params.from = from;
  }
  if (to) {
    where.push('h.recorded_at <= :to');
    params.to = to;
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS c FROM ${table} h ${clause}`).get(params).c;
  const limit = Math.max(1, Math.min(200, perPage));
  const offset = (Math.max(1, page) - 1) * limit;

  const rows = db
    .prepare(
      `SELECT h.*, p.name_fa AS parent_name, p.slug AS parent_slug, u.display_name AS created_by_name
       FROM ${table} h
       JOIN ${parent} p ON p.id = h.${fk}
       LEFT JOIN users u ON u.id = h.created_by
       ${clause}
       ORDER BY h.recorded_at DESC, h.id DESC
       LIMIT :limit OFFSET :offset`,
    )
    .all({ ...params, limit, offset });

  return { rows, total, page: Math.max(1, page), perPage: limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

/** Chart series grouped by price type: `{ buy: [{ t, price }], ... }`. */
export function getPriceSeries(kind, parentId, { from = null, to = null, types = null, limit = 2000 } = {}) {
  const { table, fk, types: allTypes } = target(kind);
  const selected = (types?.length ? types : allTypes).filter((t) => allTypes.includes(t));
  if (!selected.length) return {};

  const placeholders = selected.map((_, i) => `:t${i}`).join(', ');
  const params = { parentId, limit };
  selected.forEach((t, i) => {
    params[`t${i}`] = t;
  });

  const where = [`${fk} = :parentId`, `price_type IN (${placeholders})`];
  if (from) {
    where.push('recorded_at >= :from');
    params.from = from;
  }
  if (to) {
    where.push('recorded_at <= :to');
    params.to = to;
  }

  const rows = db
    .prepare(
      `SELECT price_type, price, recorded_at FROM ${table}
       WHERE ${where.join(' AND ')}
       ORDER BY recorded_at ASC, id ASC
       LIMIT :limit`,
    )
    .all(params);

  const series = Object.fromEntries(selected.map((t) => [t, []]));
  for (const row of rows) series[row.price_type].push({ t: row.recorded_at, price: row.price });
  return series;
}

/** Latest recorded price strictly before `before`, used for trend calculation. */
export function getPreviousPrice(kind, parentId, priceType, before) {
  const { table, fk } = target(kind);
  const row = db
    .prepare(
      `SELECT price, recorded_at FROM ${table}
       WHERE ${fk} = ? AND price_type = ? AND recorded_at < ?
       ORDER BY recorded_at DESC LIMIT 1`,
    )
    .get(parentId, priceType, before);
  return row ?? null;
}

export function countPriceRecords(kind) {
  const { table } = target(kind);
  return db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;
}

/** Adds `trend` (percentage change over the given window) to list rows. */
export function attachTrends(kind, rows, { hours = 24, fields = ['sell'] } = {}) {
  const since = toSqlDate(new Date(Date.now() - hours * 3600 * 1000));
  return rows.map((row) => {
    const trend = {};
    for (const field of fields) {
      const previous = getPreviousPrice(kind, row.id, field, since);
      const current = row[`${field}_price`];
      if (previous && previous.price > 0 && current > 0) {
        trend[field] = {
          diff: current - previous.price,
          percent: Number((((current - previous.price) / previous.price) * 100).toFixed(2)),
        };
      } else {
        trend[field] = null;
      }
    }
    return { ...row, trend };
  });
}
