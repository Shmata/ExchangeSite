-- ---------------------------------------------------------------------------
-- Mirdamad Exchange - initial schema
-- All monetary values are stored as INTEGER Tomans (تومان) to avoid float drift.
-- `is_sample = 1` marks development/demo rows so they can be purged before
-- going to production (see `npm run seed:reset`).
-- ---------------------------------------------------------------------------

CREATE TABLE users (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  username        TEXT    NOT NULL,
  password_hash   TEXT    NOT NULL,
  display_name    TEXT    NOT NULL,
  role            TEXT    NOT NULL DEFAULT 'editor' CHECK (role IN ('admin', 'editor')),
  is_active       INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until    TEXT,
  last_login_at   TEXT,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  created_by      INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_by      INTEGER REFERENCES users (id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX idx_users_username ON users (lower(username));
CREATE INDEX idx_users_active ON users (is_active);

CREATE TABLE currencies (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  code             TEXT    NOT NULL,
  slug             TEXT    NOT NULL,
  name_fa          TEXT    NOT NULL,
  name_en          TEXT    NOT NULL,
  symbol           TEXT    NOT NULL DEFAULT '',
  country_fa       TEXT    NOT NULL DEFAULT '',
  flag_emoji       TEXT    NOT NULL DEFAULT '',
  flag_image       TEXT,
  unit_label       TEXT    NOT NULL DEFAULT 'تومان',
  base_amount      INTEGER NOT NULL DEFAULT 1 CHECK (base_amount > 0),
  buy_price        INTEGER NOT NULL DEFAULT 0 CHECK (buy_price >= 0),
  sell_price       INTEGER NOT NULL DEFAULT 0 CHECK (sell_price >= 0),
  transfer_price   INTEGER NOT NULL DEFAULT 0 CHECK (transfer_price >= 0),
  description      TEXT    NOT NULL DEFAULT '',
  display_order    INTEGER NOT NULL DEFAULT 0,
  is_active        INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  is_sample        INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
  rates_updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
  created_at       TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT    NOT NULL DEFAULT (datetime('now')),
  created_by       INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_by       INTEGER REFERENCES users (id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX idx_currencies_code ON currencies (upper(code));
CREATE UNIQUE INDEX idx_currencies_slug ON currencies (slug);
CREATE INDEX idx_currencies_active_order ON currencies (is_active, display_order);
CREATE INDEX idx_currencies_updated ON currencies (rates_updated_at);

CREATE TABLE currency_price_history (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  currency_id INTEGER NOT NULL REFERENCES currencies (id) ON DELETE CASCADE,
  price_type  TEXT    NOT NULL CHECK (price_type IN ('buy', 'sell', 'transfer')),
  price       INTEGER NOT NULL CHECK (price >= 0),
  recorded_at TEXT    NOT NULL,
  note        TEXT    NOT NULL DEFAULT '',
  is_sample   INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  created_by  INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_by  INTEGER REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_currency_history_lookup ON currency_price_history (currency_id, price_type, recorded_at);
CREATE INDEX idx_currency_history_recorded ON currency_price_history (recorded_at);

CREATE TABLE coins (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  slug             TEXT    NOT NULL,
  name_fa          TEXT    NOT NULL,
  name_en          TEXT    NOT NULL DEFAULT '',
  description      TEXT    NOT NULL DEFAULT '',
  image_path       TEXT,
  unit_label       TEXT    NOT NULL DEFAULT 'تومان',
  buy_price        INTEGER NOT NULL DEFAULT 0 CHECK (buy_price >= 0),
  sell_price       INTEGER NOT NULL DEFAULT 0 CHECK (sell_price >= 0),
  display_order    INTEGER NOT NULL DEFAULT 0,
  is_active        INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  is_sample        INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
  rates_updated_at TEXT    NOT NULL DEFAULT (datetime('now')),
  created_at       TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at       TEXT    NOT NULL DEFAULT (datetime('now')),
  created_by       INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_by       INTEGER REFERENCES users (id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX idx_coins_slug ON coins (slug);
CREATE INDEX idx_coins_active_order ON coins (is_active, display_order);

CREATE TABLE coin_price_history (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  coin_id     INTEGER NOT NULL REFERENCES coins (id) ON DELETE CASCADE,
  price_type  TEXT    NOT NULL CHECK (price_type IN ('buy', 'sell')),
  price       INTEGER NOT NULL CHECK (price >= 0),
  recorded_at TEXT    NOT NULL,
  note        TEXT    NOT NULL DEFAULT '',
  is_sample   INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  created_by  INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_by  INTEGER REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_coin_history_lookup ON coin_price_history (coin_id, price_type, recorded_at);
CREATE INDEX idx_coin_history_recorded ON coin_price_history (recorded_at);

CREATE TABLE site_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL DEFAULT '',
  group_name TEXT NOT NULL DEFAULT 'general',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by INTEGER REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_site_settings_group ON site_settings (group_name);

CREATE TABLE faqs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  question      TEXT    NOT NULL,
  answer        TEXT    NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  created_by    INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_by    INTEGER REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_faqs_active_order ON faqs (is_active, display_order);

CREATE TABLE announcements (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  title         TEXT    NOT NULL,
  body          TEXT    NOT NULL DEFAULT '',
  level         TEXT    NOT NULL DEFAULT 'info' CHECK (level IN ('info', 'success', 'warning')),
  starts_at     TEXT,
  ends_at       TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  created_by    INTEGER REFERENCES users (id) ON DELETE SET NULL,
  updated_by    INTEGER REFERENCES users (id) ON DELETE SET NULL
);
CREATE INDEX idx_announcements_active_order ON announcements (is_active, display_order);
CREATE INDEX idx_announcements_window ON announcements (starts_at, ends_at);
