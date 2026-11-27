# Nana Bene I Foundation Web Application

**Domain:** `https://foundation.wattprostudies.com/`  
**Tagline:** *Learning today. Building tomorrow.*

A complete, responsive fullstack web application for **Nana Bene I Foundation** built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **PostgreSQL**, and **Drizzle ORM**.

---

## Architecture & Stack Summary

- **Frontend & Server Rendering:** Next.js App Router (React 19), Tailwind CSS v4, Plus Jakarta Sans + Quicksand + Caveat typography, accessible responsive components.
- **Database & Migrations:** PostgreSQL with Drizzle ORM (`src/db/schema.ts`, migrations in `drizzle/`).
- **Authentication & Security:**
  - `bcryptjs` (12 rounds) password hashing — never plaintext passwords.
  - Database-backed opaque HttpOnly session cookies (`nbif_session`) with `Remember me` (30-day) vs standard (24-hour) expiry.
  - Per-session CSRF tokens (`x-csrf-token`) + `Origin` verification on authenticated state-changing endpoints.
  - Sliding-window rate limiting on login, registration, password reset, donation, application, and contact routes.
  - Strict server-side RBAC enforcement (`member`, `affiliate`, `admin`) across pages and APIs.
  - One-time SHA-256 hashed tokens (`password_tokens`) for password reset and **first-login beneficiary activation** (`/set-password?token=...`).
  - Magic-byte file validation (PNG/JPG/WebP, max 2 MB) for affiliate organisation logos.
  - Immutable audit log (`audit_logs`) and honest notification delivery log (`notification_logs`).
- **Payments (GHS):** Paystack checkout (`POST /api/payments/initialize`, `POST /api/donations/initialize`), server-side verification (`POST /api/payments/verify`), and HMAC-SHA512 signed webhook verification (`POST /api/webhooks/paystack`). Donations and membership payments are stored in separate ledgers, and complimentary grants are tracked strictly as non-revenue (`GHS 0.00`).
- **Unambiguous Learning-Platform Access:** Separate per-user, per-platform records in `learning_platform_access` for **Bonjour E-Learning** (`bonjour`) and **WATT E-School** (`watt_eschool`). Confirming one platform never affects another, and each launch button opens only that confirmed platform's configured URL.
- **Engagement & Two-Way Messaging:** Member study tracker (`study_goals`), renewal countdown banners, automatic/batch renewal reminders, and two-way Admin ↔ Member messaging with opt-in SMS consent tracking.

---

## Local Development Setup

### 1. Prerequisites
- Node.js 20+
- PostgreSQL 15+

### 2. Environment Configuration
Copy `.env.example` to `.env` and fill in your environment secrets (never commit `.env`):

```bash
cp .env.example .env
```

Key variables:
- `DATABASE_URL`: PostgreSQL connection URI.
- `NEXT_PUBLIC_APP_URL`: Public origin (`https://foundation.wattprostudies.com` in production).
- `PAYSTACK_SECRET_KEY` / `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` / `PAYSTACK_WEBHOOK_SECRET`: Leave as placeholder/blank to run local Paystack sandbox verification; provide real Paystack test/live keys for real checkout.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: Optional SMTP server for confirmation emails, password resets, and beneficiary invites.
- `SMS_PROVIDER_URL`, `SMS_API_KEY`, `SMS_SENDER_ID`: Optional Ghanaian SMS gateway (e.g., Arkesel/Hubtel HTTP endpoint); used **only** when enabled in Admin Settings and the member has explicitly opted in (`sms_consent = true`).

### 3. Install Dependencies, Apply Migrations & Seed
```bash
npm install
npx drizzle-kit push
```
*(The application runs an idempotent seed automatically on startup when tables are empty — never overwriting or deleting existing rows. You can also run `npx tsx scripts/seed.ts` directly.)*

### 4. Start Development or Production Server
```bash
# Development
npm run dev

# Production
npm run build
npm run start
```

---

## Demo & Evaluation Accounts (Seeded Only When Empty)

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| **Administrator** | `admin@foundation.wattprostudies.com` | `Admin@NanaBene2026!` | Full Admin-Dashboard access |
| **Bronze Member** | `ama.mensah@example.com` | `Member@2026!` | Active Bronze (expiring in 18 days for renewal reminder demo), Bonjour `confirmed`, WATT E-School `pending` |
| **Approved Affiliate** | `director@accragirlstech.org` | `Affiliate@2026!` | Approved + Active Affiliate, listed in public Directory, can enrol beneficiaries |
| **Pending Affiliate** | `info@tamaleyouthcbo.org` | `Pending@2026!` | Pending review — beneficiary enrolment blocked until approved & active |
| **Beneficiary** | `kwame.boateng@example.com` | `Learner@2026!` | Enrolled by approved Affiliate, WATT E-School `confirmed` |

> **Before Production Launch:** Change or remove all demo accounts, confirm all flagged FAQ entries and application options in **Admin-Dashboard → Settings & FAQs**, and set live Paystack & SMTP credentials in server environment variables.

---

## Running Automated Tests & Verification

```bash
# Run automated unit & compliance tests
npx vitest run

# Type generation, TypeScript check, and Production Build
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
```

---

## Deployment (`foundation.wattprostudies.com`)

1. Provision a managed PostgreSQL database and Node.js 20+ host (or Docker container behind Nginx/Caddy TLS).
2. Set all production secrets in the host environment (`DATABASE_URL`, `NEXT_PUBLIC_APP_URL=https://foundation.wattprostudies.com`, `SESSION_SECRET`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET`, `SMTP_*`, and optional `SMS_*`).
3. Apply non-destructive migrations before starting the new release:
   ```bash
   npx drizzle-kit migrate
   ```
4. Configure Paystack Webhook URL in your Paystack Dashboard:
   - **Webhook URL:** `https://foundation.wattprostudies.com/api/webhooks/paystack`
   - **Events:** `charge.success`, `charge.failed`
5. Persist `uploads/logos/` on durable storage (volume or object storage mount; served dynamically via `/api/uploads/logos/[filename]`) so uploaded affiliate logos survive deployments.
6. Monitor `/api/health` (`{"ok":true}`) with your uptime checker.

---

## Backup & Recovery Instructions

### Automated Daily Backup (PostgreSQL)
```bash
# Create compressed logical dump with timestamp
pg_dump "$DATABASE_URL" --format=custom --no-owner --file="nbif-backup-$(date +%F-%H%M).dump"

# Back up uploaded affiliate logos
tar -czf "nbif-logos-$(date +%F).tar.gz" uploads/logos/
```
Store backups encrypted off-server (e.g., S3/Backblaze B2 with 30-day retention).

### Disaster Recovery / Restore
```bash
# 1. Create fresh target database if needed
createdb nbif_restore

# 2. Restore PostgreSQL dump
pg_restore --clean --if-exists --no-owner --dbname="postgresql://user:pass@host:5432/nbif_restore" nbif-backup-YYYY-MM-DD-HHMM.dump

# 3. Restore affiliate logos
tar -xzf nbif-logos-YYYY-MM-DD.tar.gz -C .

# 4. Verify database connectivity and health endpoint
curl -sf https://foundation.wattprostudies.com/api/health
```
