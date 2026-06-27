# Deploying ApnaDukan

This guide runs ApnaDukan on a small server (a cheap/free **VPS** — e.g. Hetzner,
DigitalOcean, Oracle Cloud Free Tier, an AWS Lightsail box). One command brings up
the database, the app, and **automatic HTTPS** via Caddy.

You need: a server with **Docker** installed, and a **domain name** you can point
at it.

---

## 1. Point your domain at the server

In your domain registrar / DNS, create an **A record** for the domain (or a
subdomain like `shop.example.com`) pointing to your server's public IP.

```
shop.example.com   A   <your-server-ip>
```

Wait for it to propagate (usually minutes). HTTPS won't work until DNS resolves
to this server, because Let's Encrypt verifies the domain.

---

## 2. Get the code onto the server

```bash
ssh you@your-server-ip

# Install Docker if needed (Debian/Ubuntu):
curl -fsSL https://get.docker.com | sh

# Clone your repo:
git clone https://github.com/<your-username>/ApnaDukan.git
cd ApnaDukan
```

---

## 3. Create the `.env` file

```bash
cp .env.example .env
nano .env
```

Set at minimum:

```ini
# Strong database password (the DB is NOT exposed to the internet, but still).
POSTGRES_PASSWORD=change-me-to-something-strong

# Your domain + the public URL (https).
DOMAIN=shop.example.com
NEXT_PUBLIC_APP_URL=https://shop.example.com
ACME_EMAIL=you@example.com
```

Add any third-party keys you have (all optional — the app runs without them):

```ini
RAZORPAY_KEY_ID=...           # online payments (else COD only)
RAZORPAY_KEY_SECRET=...
OLA_MAPS_API_KEY=...          # address geocoding (else "use my location")
GOOGLE_CLIENT_ID=...          # Google login (else phone OTP only)
GOOGLE_CLIENT_SECRET=...
NOTIFY_PROVIDER=whatsapp_cloud # order notifications (else skipped)
WHATSAPP_TOKEN=...
WHATSAPP_PHONE_ID=...
SMS_PROVIDER_CONFIGURED=true   # real SMS OTP (else dev OTP shown on screen)
```

> Never commit `.env` — it is git-ignored.

---

## 4. Start everything

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

This will:

1. Build the optimised production image (`Dockerfile.prod`).
2. Start **Postgres** (data persisted in a Docker volume).
3. Start the **app**, which **runs database migrations automatically** on boot,
   then serves Next.js in production mode.
4. Start **Caddy**, which fetches a free **Let's Encrypt HTTPS certificate** for
   your `DOMAIN` and reverse-proxies traffic to the app.

Open **https://your-domain** — the store is live. On a phone, the browser will
offer **"Add to Home Screen"** (it's a PWA).

Check status / logs:

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f app
docker compose -f docker-compose.prod.yml logs -f caddy   # TLS issues show here
```

Health check: `https://your-domain/api/health` should return `{"status":"ok"}`.

---

## 5. First-run setup

The schema is migrated automatically.

**Make yourself an admin:** set `ADMIN_PHONES` (and/or `ADMIN_EMAILS`) in `.env`
to the phone/email you'll log in with, then restart:

```ini
ADMIN_PHONES=+91XXXXXXXXXX
```

```bash
docker compose -f docker-compose.prod.yml up -d
```

Now open **/admin**, log in with that phone (or Google email), and use the
Settings screen to set your store name, contact numbers, delivery radius, and
**store latitude/longitude** (so the delivery geofence works). The panel is
locked to the allowlist — everyone else is blocked.

Optionally load sample products for a quick look:

```bash
docker compose -f docker-compose.prod.yml exec app npm run db:seed:catalog
```

---

## 6. Updating to a new version

```bash
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

Migrations re-run safely on every start (they use `IF NOT EXISTS`). Uploaded
product images and the database survive updates (they live in Docker volumes).

---

## Backups

The important state is two Docker volumes: the database and uploaded images.

```bash
# Database dump:
docker compose -f docker-compose.prod.yml exec db \
  pg_dump -U apnadukan apnadukan > backup-$(date +%F).sql
```

Copy that file off the server regularly (e.g. `scp`, or a cron + object storage).

---

## Notes & troubleshooting

- **Admin panel** is protected by login + an allowlist (`ADMIN_PHONES` /
  `ADMIN_EMAILS`). If `/admin` says "access denied", the logged-in account isn't
  on the allowlist — add it to `.env` and restart. If it sends you to log in,
  you have no session cookie yet.
- **HTTPS not issuing?** Confirm DNS points at the server and ports **80/443**
  are open in the firewall/security group. Watch `docker compose ... logs caddy`.
- **Ola Maps / Razorpay / Google** are all optional — leave their keys blank and
  the app degrades gracefully (COD-only, "use my location", phone-only login).
- **Razorpay/Google redirect URLs** must use your real domain
  (`https://your-domain/api/auth/google/callback`).
- The database port is intentionally **not** exposed to the internet; connect via
  `docker compose ... exec db psql -U apnadukan` when you need to.
