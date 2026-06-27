# CLAUDE.md — Rules for ApnaDukan

> This file governs how this project is built. **Every session (human or AI) must
> read and obey it before writing code.** It captures the product, the two
> non-negotiable rules, the fixed tech stack, the architecture principles, and
> the phase plan. When in doubt, follow this file.

---

## Product in one line

Customers browse products by category, search, add to cart, and order for home
delivery within a delivery radius. An **admin (the shop owner) controls
EVERYTHING** — products, prices, categories, banners, delivery rules — from an
admin panel, **without touching code**.

---

## TWO NON-NEGOTIABLE RULES

### 1) Dynamic / config-driven — NOTHING hardcoded

Any value the business might change later MUST be editable without changing
code. We use **two layers**:

- **`settings` database table (key/value)** — editable from the admin panel.
  Holds BUSINESS values:
  `delivery_radius_km`, `free_delivery_threshold`, `delivery_charge`,
  `min_order_value`, `store_latitude`, `store_longitude`, `store_name`,
  `support_phone`, `whatsapp_number`, `banner_message`, `store_open` (true/false),
  `currency_symbol`.
  Read these via **`lib/settings.ts`** — never query the table directly from a
  component.

- **`lib/config.ts`** — TECHNICAL constants and reading API keys from environment
  variables (`.env`). **Never paste API keys directly in code.**

So: prices, radius, thresholds, phone numbers, banner text, categories, products
— **ALL come from the database or config, never hardcoded in components.**

> If you find yourself typing a literal price, radius, phone number, URL, or key
> into a component, STOP — it belongs in the `settings` table or `lib/config.ts`.

### 2) Clear comments EVERYWHERE

Above every function, component, and non-obvious block, write a short
plain-English comment explaining **WHAT it does and WHY it exists** (not just
restating the code). Goal: **a beginner can read the file top-to-bottom and
understand the flow.**

Example style:

```ts
// Reads delivery settings from DB so the owner can change the radius
// from the admin panel without us editing any code.
```

---

## Tech stack (FIXED — do not substitute)

- **Next.js 14 (App Router) + TypeScript**
- **Tailwind CSS**, mobile-first UI
- **PostgreSQL** (runs inside Docker)
- **Docker + docker-compose** — everything containerized; runs with `docker compose up`
- **PWA** — installable "Add to Home Screen" (no Play Store needed for now)
- **Ola Maps** — delivery-radius geofence (free tier)
- **Razorpay** — online payments (UPI/cards); also support **COD**
- **Auth** — phone or Google login

---

## Architecture principles

- Clean folder structure:
  - `app/` — routes (App Router)
  - `app/admin/` — admin panel
  - `app/api/` — server routes
  - `components/` — reusable UI
  - `lib/` — `db`, `config`, `settings`, helpers
  - `db/` — `schema.sql`
  - `scripts/` — migrate / seed
- **One database access layer in `lib/db`.** Do NOT scatter raw queries across
  components. All SQL goes through `lib/db` (and domain helpers like
  `lib/settings.ts`).
- **Reusable components** (`ProductCard`, `CategoryRow`, `Banner`, `CartButton`)
  — no copy-paste UI.
- **Server actions / API routes for all writes.** Never trust the client for
  prices — **always recompute totals on the server from the DB.**
- **Environment variables for ALL secrets** (DB URL, Razorpay keys, Ola Maps
  key). Read them only through `lib/config.ts`.
- Always use **parameterised SQL** (`$1, $2`) — never string-concatenate user
  input into queries.

---

## Current folder map

```
ApnaDukan/
├─ app/
│  ├─ layout.tsx        # root shell; title from settings.store_name
│  ├─ page.tsx          # storefront: Banner + Storefront (search/rows)
│  ├─ globals.css       # Tailwind entry + global styles
│  ├─ cart/             # page.tsx (cart) + actions.ts (cart/checkout actions)
│  ├─ checkout/         # page.tsx (loads addresses → Checkout)
│  ├─ order/[id]/       # order-success page (owner-scoped)
│  └─ admin/            # admin panel (NOT yet auth-protected)
│     ├─ layout.tsx     # admin shell + nav
│     ├─ page.tsx       # dashboard (live counts)
│     ├─ actions.ts     # ALL admin server actions (writes go through here)
│     ├─ products/      # list, new, [id]/edit
│     ├─ categories/    # list + add + reorder + edit
│     └─ settings/      # edit banner/phone/whatsapp
├─ components/
│  ├─ Banner.tsx        # sticky storefront banner (call + whatsapp)
│  ├─ Storefront.tsx    # client: search + section layout
│  ├─ CategoryRow.tsx   # reusable titled row of ProductCards
│  ├─ ProductCard.tsx   # reusable product tile (Add/qty → cart)
│  ├─ cart/             # CartProvider, CartButton, useCartSummary (client)
│  ├─ checkout/Checkout.tsx  # client: address + payment + place order
│  └─ admin/ProductForm.tsx  # shared add/edit product form
├─ lib/
│  ├─ config.ts         # env/secret loader + SETTINGS_DEFAULTS (Layer 2)
│  ├─ db.ts             # the ONE database access layer (pool, query, withTransaction)
│  ├─ settings.ts       # typed read/write for the settings table (Layer 1)
│  ├─ types.ts          # shared Category/Product shapes
│  ├─ categories.ts     # category data layer
│  ├─ products.ts       # product data layer
│  ├─ cart.ts           # SERVER cart pricing (recompute totals from DB)
│  ├─ user.ts           # temporary guest-id cookie (until Phase 7 auth)
│  ├─ addresses.ts      # address data layer
│  ├─ orders.ts         # order data layer (transactional create + snapshots)
│  ├─ upload.ts         # save uploaded images → public/uploads
│  └─ format.ts         # money/phone formatting helpers
├─ db/
│  └─ schema.sql        # settings + categories + products + addresses/orders/order_items
├─ scripts/
│  ├─ migrate.ts        # runs schema.sql (safe to re-run)
│  ├─ seed.ts           # inserts SETTINGS_DEFAULTS (won't overwrite)
│  └─ seed-catalog.ts   # OPTIONAL sample categories/products (dev only)
├─ public/uploads/      # runtime product images (git-ignored)
├─ Dockerfile
├─ docker-compose.yml   # app + postgres
├─ .env.example         # template; copy to .env
└─ CLAUDE.md            # this file
```

---

## Phase plan

Build in PHASES. **Do not build everything at once.** Stop and confirm each
phase runs before moving on. Keep this list updated as phases complete.

- **Phase 1 — Foundation ✅ (DONE)**
  Next.js + TS + Tailwind, Docker + compose (app + postgres), `lib/db`,
  `lib/config`, `lib/settings`, `settings` table + migrate/seed, README,
  `.env.example`, first git commit. No products/cart/UI yet.

- **Phase 2 — Catalog data model & admin foundations ✅ (DONE)**
  Tables for `categories` and `products` (with auto-computed `discount`). Admin
  panel at `/admin`: product CRUD (+ image upload, active/trending toggles),
  category CRUD (+ reorder, type, active), and a Settings editor for
  banner_message / support_phone / whatsapp_number. Image handling via
  `lib/upload.ts` → `public/uploads`. Optional `db:seed:catalog` sample data.

- **Phase 3 — Storefront ✅ (DONE — built alongside Phase 2)**
  Home page with sticky `Banner` (message + tap-to-call + WhatsApp, all from
  settings), name search, a `Trending` row, and one `CategoryRow` per category
  in sort_order. Reusable `ProductCard` (price, struck-through MRP, auto
  discount %, unit, Add, data-driven Out-of-stock). All values from the DB.
  Still TODO in a later pass: dedicated category pages.

- **Phase 4 — Cart & checkout (server-authoritative) ✅ (DONE — COD only)**
  localStorage cart (ids + qty only) via `CartProvider`; `lib/cart.priceCart`
  recomputes subtotal/delivery/total on the SERVER from DB prices (client never
  sends a price). Free-delivery threshold, delivery_charge, min_order_value all
  read from `settings`; live "Add ₹X for FREE delivery" nudge. Checkout: saved
  addresses + add-address, COD payment (UPI/card disabled). `placeOrderAction`
  re-prices, validates, and writes `orders` + `order_items` (+ stock decrement)
  in one transaction; `*_snapshot` fields preserve historical name/price.
  Order-success page at `/order/[id]`, scoped to the owner. NOTE: identity is a
  temporary guest-id cookie (`ad_uid`, lib/user.ts) until Phase 7 auth.
  Still TODO: UPI/card (Phase 6), admin order view (Phase 6).

- **Phase 5 — Delivery geofence (Ola Maps)**
  Check the customer's location against `store_lat/lng` + `delivery_radius_km`.
  Block/allow checkout based on the geofence.

- **Phase 6 — Payments**
  Razorpay (UPI/cards) **and COD**. Verify payments on the server. Orders table,
  order status, owner order view in admin.

- **Phase 7 — Auth**
  Phone or Google login for customers; protect the admin panel.

- **Phase 8 — PWA & polish**
  Manifest, icons, service worker, "Add to Home Screen", offline niceties,
  performance pass.

> Phase boundaries are guidance, not a cage — but never skip ahead past what the
> user asked for in the current message.

---

## Definition of done for any change

1. No hardcoded business values — they live in `settings` or `lib/config.ts`.
2. Clear beginner-friendly comments on functions, components, tricky blocks.
3. All DB access goes through `lib/db` / domain helpers.
4. Writes happen on the server; prices/totals recomputed server-side from DB.
5. Secrets only via env vars through `lib/config.ts`.
6. It runs: `docker compose up` works, the relevant page/flow loads.
