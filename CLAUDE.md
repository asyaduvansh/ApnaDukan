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

## Current folder map (foundation)

```
ApnaDukan/
├─ app/
│  ├─ layout.tsx        # root shell; title from settings.store_name
│  ├─ page.tsx          # foundation home page (proves the stack works)
│  └─ globals.css       # Tailwind entry + global styles
├─ components/          # (empty for now) reusable UI
├─ lib/
│  ├─ config.ts         # env/secret loader + SETTINGS_DEFAULTS (Layer 2)
│  ├─ db.ts             # the ONE database access layer (pg pool + query helpers)
│  └─ settings.ts       # typed read/write for the settings table (Layer 1)
├─ db/
│  └─ schema.sql        # tables (only `settings` so far)
├─ scripts/
│  ├─ migrate.ts        # runs schema.sql (safe to re-run)
│  └─ seed.ts           # inserts SETTINGS_DEFAULTS (won't overwrite)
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

- **Phase 2 — Catalog data model & admin foundations**
  Tables for `categories` and `products`. Admin panel shell at `/admin` with a
  Settings editor (edit the `settings` table from the UI — proves the
  config-driven rule). CRUD for categories & products. Image handling.

- **Phase 3 — Storefront**
  Home page with banner + category rows, category pages, product listing,
  search. Reusable `ProductCard`, `CategoryRow`, `Banner`. All values from DB.

- **Phase 4 — Cart & checkout (server-authoritative)**
  Cart, address capture, **server-side total recomputation** from the DB,
  delivery charge / free-delivery threshold / min-order logic from `settings`.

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
