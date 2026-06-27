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
│  ├─ cart/             # page.tsx (cart) + actions.ts (cart/checkout/payment actions)
│  ├─ checkout/         # page.tsx (login-gated; per-address geofence → Checkout)
│  ├─ order/[id]/       # order-success page (owner-scoped)
│  ├─ orders/           # customer order history + [id] tracking timeline
│  ├─ login/            # phone-OTP login page + actions
│  ├─ admin-denied/     # shown to logged-in non-admins (outside /admin)
│  ├─ api/auth/         # google/start, google/callback, logout (route handlers)
│  └─ admin/            # admin panel (login + allowlist protected)
│     ├─ layout.tsx     # admin shell + nav
│     ├─ page.tsx       # dashboard (counts + daily revenue + top sellers)
│     ├─ actions.ts     # ALL admin server actions (writes go through here)
│     ├─ orders/        # order list (+ status filter) + [id] status change
│     ├─ products/      # list, new, [id]/edit
│     ├─ categories/    # list + add + reorder + edit
│     ├─ coupons/       # coupon CRUD (create/toggle/delete)
│     └─ settings/      # banner/contact + delivery/geofence settings
├─ components/
│  ├─ Banner.tsx        # sticky storefront banner (call + whatsapp)
│  ├─ Storefront.tsx    # client: search + section layout
│  ├─ CategoryRow.tsx   # reusable titled row of ProductCards
│  ├─ ProductCard.tsx   # reusable product tile (Add/qty → cart)
│  ├─ cart/             # CartProvider, CartButton, useCartSummary (client)
│  ├─ checkout/Checkout.tsx  # client: address + geofence + payment + coupon
│  ├─ auth/             # LoginForm (client), AccountBar (server)
│  ├─ orders/           # StatusBadge, StatusTimeline, ReorderButton
│  └─ admin/ProductForm.tsx  # shared add/edit product form
├─ lib/
│  ├─ config.ts         # env/secret loader + SETTINGS_DEFAULTS (Layer 2)
│  ├─ db.ts             # the ONE database access layer (pool, query, withTransaction)
│  ├─ settings.ts       # typed read/write for the settings table (Layer 1)
│  ├─ types.ts          # shared Category/Product shapes
│  ├─ categories.ts     # category data layer
│  ├─ products.ts       # product data layer
│  ├─ cart.ts           # SERVER cart pricing (totals + coupon discount from DB)
│  ├─ orderStatus.ts    # client-safe order lifecycle (flow + labels)
│  ├─ coupons.ts        # coupon data layer + server-side validateCoupon
│  ├─ notify.ts         # pluggable status notifications (skips if unconfigured)
│  ├─ user.ts           # identity helpers (now backed by the logged-in session)
│  ├─ session.ts        # login sessions (DB-backed, httpOnly cookie)
│  ├─ admin.ts          # admin allowlist + guards (assertAdminAccess/requireAdmin)
│  ├─ users.ts          # users data layer (phone / Google)
│  ├─ otp.ts            # phone OTP create/verify (hashed, single-use)
│  ├─ sms.ts            # OTP delivery seam (DEV mode reveals code; plug a gateway)
│  ├─ geo.ts            # haversine + checkDeliveryArea (geofence from settings)
│  ├─ olamaps.ts        # Ola Maps geocoding (address text → lat/lng)
│  ├─ razorpay.ts       # create order + server-side signature VERIFY
│  ├─ addresses.ts      # address data layer (+ lat/lng for geofence)
│  ├─ orders.ts         # order data layer (tx create, snapshots, markOrderPaid)
│  ├─ upload.ts         # save uploaded images → public/uploads
│  └─ format.ts         # money/phone formatting helpers
├─ db/
│  └─ schema.sql        # settings/categories/products/addresses/orders/order_items
│                       #   + users/sessions/phone_otps + coupons
│                       #   (+ orders.razorpay_*, orders.discount/coupon_code cols)
├─ scripts/
│  ├─ migrate.mjs       # plain-node migration runner (dev + prod; no tsx)
│  ├─ generate-icons.mjs# generates PWA PNG icons (no image lib) → public/icons
│  ├─ seed.ts           # inserts SETTINGS_DEFAULTS (won't overwrite)
│  └─ seed-catalog.ts   # OPTIONAL sample categories/products (dev only)
├─ public/
│  ├─ icons/            # generated PWA app icons (committed)
│  ├─ sw.js             # service worker (offline + caching)
│  ├─ offline.html      # offline fallback page
│  └─ uploads/          # runtime product images (git-ignored)
├─ middleware.ts        # edge gate: redirect anonymous away from /admin
├─ docker/entrypoint.sh # prod start: migrate then `next start`
├─ Dockerfile           # DEV image (hot reload)
├─ Dockerfile.prod      # PROD multi-stage build
├─ docker-compose.yml   # dev: app + postgres
├─ docker-compose.prod.yml # prod: db + app + Caddy (auto-HTTPS)
├─ Caddyfile            # reverse proxy + automatic HTTPS
├─ DEPLOY.md            # VPS deployment walkthrough
├─ .env.example         # template; copy to .env
└─ CLAUDE.md            # this file

(also: app/manifest.webmanifest, app/api/health, app/loading.tsx,
 app/error.tsx, app/global-error.tsx, app/not-found.tsx, route-level loading.tsx;
 components/pwa/ServiceWorkerRegister, components/ui/{ToastProvider,Skeleton})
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

- **Phase 5 — Delivery geofence (Ola Maps) ✅ (DONE)**
  `lib/geo.checkDeliveryArea` measures haversine distance from the store to the
  address and compares to `delivery_radius_km` — all from `settings`, so the
  owner changes 5 → 7 → 10 km from the admin panel (Settings → Delivery &
  geofence) with no code change. Address coords come from the browser's "Use my
  location" or Ola Maps geocoding (`lib/olamaps`). Enforced server-side in
  `placeOrderAction` and surfaced per-address at checkout. Store at 0,0 disables
  the geofence. Out-of-range → "Sorry, we don't deliver here yet."

- **Phase 6 — Payments ✅ (DONE — Razorpay + COD)**
  COD kept. Razorpay (UPI/cards) via `lib/razorpay`: server creates the Razorpay
  order for the SERVER total; the browser pays; `verifyPaymentAction` checks the
  HMAC signature with the key secret and only then `markOrderPaid` flips
  payment_status → 'paid' / status → 'placed' (idempotent). Online orders sit at
  'awaiting_payment' until verified. All keys via env (`lib/config`); offline
  when keys absent (COD-only). Still TODO: owner order view in admin.

- **Phase 7 — Auth ✅ (DONE — customers AND admin)**
  Phone OTP (`lib/otp` + DB sessions in `lib/session`) and Google OAuth
  (`/api/auth/google/*`). Users in `users` table; login at `/login`; logout at
  `/api/auth/logout`; greeting via `AccountBar`. **Checkout is login-gated**
  (`/checkout` redirects to `/login?next=…`; write actions require a user).
  Dev OTP mode shows the code on screen when no SMS gateway is set
  (`SMS_PROVIDER_CONFIGURED`).
  **Admin panel is now protected** (`lib/admin`): admin = a logged-in user whose
  phone/email is in `ADMIN_PHONES` / `ADMIN_EMAILS` (config-driven; panel stays
  locked until set). Enforced in THREE layers: `middleware.ts` (edge redirect for
  anonymous), `assertAdminAccess()` at the top of every admin page (redirects
  non-admins to `/admin-denied` before any data loads — a layout alone can't stop
  a page rendering), and `requireAdmin()` in every admin server action (the real
  write boundary). Non-admins never see admin data.

- **Phase 8 — PWA, polish & production deploy ✅ (DONE)**
  PWA: generated app icons (`scripts/generate-icons.mjs` → `public/icons`),
  dynamic manifest (`/manifest.webmanifest`, name from `settings`), service
  worker (`public/sw.js`: network-first navigations + offline fallback,
  cache-first static), `ServiceWorkerRegister` (prod only), theme/apple metadata
  → installable "Add to Home Screen". Polish: route `loading.tsx` skeletons,
  `error.tsx`/`global-error.tsx`/`not-found.tsx`, a toast system
  (`components/ui/ToastProvider`) wired to add-to-cart/reorder/checkout, lazy
  images. Production: `Dockerfile.prod` (multi-stage build, runs migrations via
  plain-node `scripts/migrate.mjs` then `next start`), `docker-compose.prod.yml`
  (db + app + **Caddy auto-HTTPS**), `/api/health`, and `DEPLOY.md` (VPS
  walkthrough). NOTE: `requireEnv` tolerates `next build` (no runtime env), and
  root-layout metadata falls back to the default name when the DB is unreachable
  at build.

- **Phase 9 — Order lifecycle & convenience ✅ (DONE)**
  Lifecycle in `lib/orderStatus` (Placed → Packed → Out for delivery →
  Delivered, + Cancelled). Admin: order list with status filter
  (`/admin/orders`), per-order status change (`/admin/orders/[id]`), and a
  dashboard with daily/7-day revenue + top sellers. Customer: order history
  (`/orders`), tracking timeline (`/orders/[id]`), and one-tap **Reorder**
  (re-adds items, cart re-prices fresh). Status changes fire a **pluggable
  notification** (`lib/notify`: `NOTIFY_PROVIDER` = ''/log/whatsapp_cloud) that
  **skips silently when unconfigured — never crashes**. Coupons (`coupons`
  table + `lib/coupons`): admin CRUD (`/admin/coupons`), applied at the cart and
  **re-validated + recomputed server-side** in `priceCart`; the discount is
  stored on the order (`orders.discount` / `coupon_code`). Still TODO: protect
  the admin panel (Phase 7), PWA (Phase 8).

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
