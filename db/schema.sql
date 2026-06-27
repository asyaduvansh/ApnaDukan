-- db/schema.sql
--
-- Database schema for ApnaDukan.
--
-- The migrate script runs this WHOLE file, so everything must be safe to re-run
-- ("IF NOT EXISTS"). New tables for future phases get added here.

-- ---------------------------------------------------------------------------
-- settings — key/value store for owner-editable BUSINESS values (Phase 1).
--   key        - the setting name, e.g. 'delivery_charge' (unique).
--   value      - stored as text; the app parses it to number/bool as needed.
--   updated_at - bumped whenever the owner changes a value (audit/debugging).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- categories — the groups products are organised into on the storefront.
--
--   type lets the owner mark a section as 'seasonal' or 'trending' so they can,
--   for example, rename "Summer Essentials" to "Winter Essentials" later from
--   the admin panel without any code change.
--
--   sort_order controls the on-screen order; the admin panel reorders by
--   changing these numbers. is_active hides a category without deleting it.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  slug       TEXT UNIQUE NOT NULL,
  -- Constrained to the three kinds the business uses; defaults to 'permanent'.
  type       TEXT NOT NULL DEFAULT 'permanent'
             CHECK (type IN ('permanent', 'seasonal', 'trending')),
  icon       TEXT,                          -- emoji or icon name shown next to the title
  sort_order INTEGER NOT NULL DEFAULT 0,    -- lower = shown first
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- products — the items customers browse and (later) buy.
--
--   price/mrp are money, so NUMERIC(10,2) (never floats for money).
--   `discount` is a GENERATED column: Postgres computes the % off automatically
--   from price and mrp on every write, so the owner only ever sets price + mrp
--   and the discount badge stays correct with zero extra work and no hardcoding.
--
--   stock drives the "Out of stock" state on the storefront (data, not code).
--   is_active hides a product; is_trending puts it in the Trending row.
--   category_id links to a category; ON DELETE SET NULL keeps the product if
--   its category is removed (it just becomes uncategorised).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT,
  price       NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  mrp         NUMERIC(10, 2) NOT NULL CHECK (mrp >= 0),
  -- Auto-calculated whole-number discount %. Guards against divide-by-zero.
  discount    INTEGER GENERATED ALWAYS AS (
                CASE WHEN mrp > 0 THEN ROUND((mrp - price) / mrp * 100)::int ELSE 0 END
              ) STORED,
  stock       INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  unit        TEXT,                          -- e.g. "500g", "1L", "pack of 6"
  image_url   TEXT,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for the lookups the storefront does most (by category, trending).
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category_id);
CREATE INDEX IF NOT EXISTS idx_products_trending ON products (is_trending) WHERE is_trending = TRUE;
