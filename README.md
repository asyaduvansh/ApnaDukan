# ApnaDukan

A local quick-commerce (Blinkit-style) web app for a small-radius delivery
business. Customers browse by category, search, add to cart, and order for home
delivery. The shop owner controls **everything** — products, prices, banners,
delivery rules — from an admin panel, **without touching code**.

> **Read [`CLAUDE.md`](./CLAUDE.md) before contributing.** It contains the two
> non-negotiable rules (config-driven, comments everywhere), the tech stack, the
> architecture principles, and the phase plan.

**Status:** Feature-complete MVP — storefront, cart/checkout (COD + Razorpay),
delivery geofence, phone/Google auth (customer **and** admin-allowlist), order
lifecycle + history/reorder, coupons, notifications, and an installable **PWA**.
Production deploy via [`DEPLOY.md`](./DEPLOY.md).

---

## Tech stack

Next.js 14 (App Router) · TypeScript · Tailwind CSS · PostgreSQL · Docker /
docker-compose · PWA · Ola Maps (geofence) · Razorpay + COD (payments) · phone /
Google auth.

---

## Run it (Docker — recommended)

You need **Docker** and **Docker Compose** installed.

```bash
# 1. Create your local env file from the template.
cp .env.example .env

# 2. Start the app + database.
docker compose up
#   (add --build the first time, or after changing dependencies)

# 3. In a SECOND terminal, create the tables and seed default settings (once).
docker compose exec app npm run db:setup
```

Open <http://localhost:3000>. The home page shows the store name, banner, and
delivery settings — all read live from the database, proving the
"nothing hardcoded" rule works end-to-end.

To stop: `Ctrl+C`, then `docker compose down` (add `-v` to also wipe the
database volume).

---

## Deploy to a server (production)

A separate production setup builds an optimised image and runs the app behind
**Caddy** with **automatic HTTPS**:

```bash
cp .env.example .env   # set DOMAIN, NEXT_PUBLIC_APP_URL=https://..., ACME_EMAIL
docker compose -f docker-compose.prod.yml up -d --build
```

The app runs database migrations automatically on startup. Full step-by-step
instructions (DNS, HTTPS, backups, updates) are in **[`DEPLOY.md`](./DEPLOY.md)**.

---

## Run it (without Docker)

You need **Node.js 20+** and a **PostgreSQL** server you can connect to.

```bash
cp .env.example .env
# Edit .env: set DATABASE_URL to your Postgres, using localhost (not `db`).

npm install
npm run db:setup   # create tables + seed default settings
npm run dev        # start the dev server at http://localhost:3000
```

---

## Useful scripts

| Command              | What it does                                         |
| -------------------- | ---------------------------------------------------- |
| `npm run dev`        | Start Next.js dev server (hot reload).               |
| `npm run build`      | Production build.                                    |
| `npm run start`      | Run the production build.                            |
| `npm run db:migrate` | Create/update tables from `db/schema.sql` (re-runnable). |
| `npm run db:seed`    | Insert default settings (won't overwrite existing).  |
| `npm run db:setup`   | `db:migrate` then `db:seed`.                          |

---

## Configuration — the two layers

1. **Business values** live in the `settings` database table and are edited from
   the admin panel (a later phase). Defaults are seeded from `SETTINGS_DEFAULTS`
   in `lib/config.ts`. Read them through `lib/settings.ts`.
2. **Technical values / secrets** (DB URL, Razorpay keys, Ola Maps key) come from
   environment variables in `.env`, read only through `lib/config.ts`.

**Never** paste prices, phone numbers, radii, URLs, or API keys directly into
components. See `CLAUDE.md`.

---

## Project layout

See the folder map in [`CLAUDE.md`](./CLAUDE.md#current-folder-map-foundation).
