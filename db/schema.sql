-- db/schema.sql
--
-- Database schema for ApnaDukan.
--
-- Phase 1 (foundation) only creates the `settings` table — the key/value store
-- that holds every business value the shop owner can edit from the admin panel
-- (delivery radius, prices, phone numbers, banner text, store open/closed...).
--
-- Future phases will add products, categories, carts, orders, etc. to THIS file.
-- The migrate script runs this whole file and it must stay safe to re-run, so
-- everything uses "IF NOT EXISTS".

-- Key/value settings table.
--   key        - the setting name, e.g. 'delivery_charge' (unique).
--   value      - stored as text; the app parses it to number/bool as needed.
--   updated_at - bumped whenever the owner changes a value (audit/debugging).
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
