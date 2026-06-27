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

-- ---------------------------------------------------------------------------
-- addresses — saved delivery addresses for a customer.
--
--   user_id is a TEXT identifier. Auth isn't built yet (Phase 7), so for now it
--   holds a per-browser "guest id" from a cookie (see lib/user.ts); when real
--   login arrives it will hold the authenticated user's id instead — no schema
--   change needed.
--
--   lat/lng are stored for the Phase 5 delivery-radius geofence; they're left
--   NULL for now and will be filled by an Ola Maps picker later.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS addresses (
  id           SERIAL PRIMARY KEY,
  user_id      TEXT NOT NULL,
  label        TEXT,                         -- e.g. "Home", "Office"
  address_text TEXT NOT NULL,
  lat          NUMERIC(9, 6),
  lng          NUMERIC(9, 6),
  is_default   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses (user_id);

-- ---------------------------------------------------------------------------
-- orders — one row per placed order.
--
--   subtotal / delivery_charge / total are ALWAYS computed on the server from
--   live DB prices at checkout (never from client-supplied values).
--
--   address_snapshot is JSONB: we copy the chosen address INTO the order so the
--   order keeps the exact delivery details even if the customer later edits or
--   deletes that saved address.
--
--   payment_method is 'cod' for now (UPI/card come in a later phase).
--   payment_status starts 'pending' (cash collected on delivery).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id               SERIAL PRIMARY KEY,
  user_id          TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'placed',
  subtotal         NUMERIC(10, 2) NOT NULL,
  delivery_charge  NUMERIC(10, 2) NOT NULL,
  total            NUMERIC(10, 2) NOT NULL,
  payment_method   TEXT NOT NULL,
  payment_status   TEXT NOT NULL DEFAULT 'pending',
  address_snapshot JSONB NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id);

-- ---------------------------------------------------------------------------
-- order_items — the line items of an order.
--
--   name_snapshot / price_snapshot capture the product's name and unit price AT
--   THE TIME OF ORDER, so historical orders stay correct even if the owner later
--   renames the product or changes its price. product_id keeps a link back
--   (ON DELETE SET NULL) but the snapshots are the source of truth for receipts.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS order_items (
  id             SERIAL PRIMARY KEY,
  order_id       INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id     INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name_snapshot  TEXT NOT NULL,
  price_snapshot NUMERIC(10, 2) NOT NULL,
  qty            INTEGER NOT NULL CHECK (qty > 0)
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);

-- Online-payment bookkeeping for orders paid via Razorpay. Added with ALTER so
-- this migration stays safe to run on an existing database. For COD orders these
-- stay NULL. We store Razorpay's order id (created server-side at checkout) and,
-- once the SERVER has verified the payment signature, the payment id.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_order_id   TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT;

-- Coupon bookkeeping on an order. `discount` is the amount taken off (computed on
-- the SERVER at checkout from a validated coupon), `coupon_code` records which
-- code was used. NULL/0 when no coupon was applied.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount    NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code TEXT;

-- ---------------------------------------------------------------------------
-- coupons — discount codes the owner creates and the customer applies at cart.
--
--   type 'flat'    → value is a fixed amount off (e.g. ₹50).
--   type 'percent' → value is a percentage off (e.g. 10 = 10%).
--   min_order      → only valid once the item subtotal reaches this amount.
--   expiry         → optional expiry timestamp (NULL = never expires).
--   is_active      → lets the owner switch a code off without deleting it.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS coupons (
  id         SERIAL PRIMARY KEY,
  code       TEXT UNIQUE NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('flat', 'percent')),
  value      NUMERIC(10, 2) NOT NULL CHECK (value >= 0),
  min_order  NUMERIC(10, 2) NOT NULL DEFAULT 0,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  expiry     TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- users — registered customers (Phase 7 auth).
--
--   A user can sign in by PHONE (OTP) or GOOGLE; we store whichever identifiers
--   they used. phone/email/google_sub are UNIQUE (when present) so the same
--   person maps to one account no matter how they log in.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id         SERIAL PRIMARY KEY,
  name       TEXT,
  phone      TEXT UNIQUE,
  email      TEXT UNIQUE,
  google_sub TEXT UNIQUE,                 -- Google's stable account id ("sub")
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- sessions — server-side login sessions.
--
--   When a user logs in we create a random token, store it here, and put it in an
--   httpOnly cookie. Keeping sessions in the DB (rather than only a signed cookie)
--   means we can expire/revoke them. Expired rows are simply ignored on read.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

-- ---------------------------------------------------------------------------
-- phone_otps — one-time codes for phone login.
--
--   We never store the raw code: only a hash of it (code_hash). The code is
--   short-lived (expires_at) and single-use (consumed). attempts caps guessing.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS phone_otps (
  id         SERIAL PRIMARY KEY,
  phone      TEXT NOT NULL,
  code_hash  TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed   BOOLEAN NOT NULL DEFAULT FALSE,
  attempts   INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_phone_otps_phone ON phone_otps (phone);
