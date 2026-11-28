# Nana Bene I Foundation website

**Learning today. Building tomorrow.**

Public website, membership, payments, dashboards and administration for Nana Bene I Foundation.

- [Stack](#stack) · [Quick start](#quick-start) · [Configuration](#configuration) · [Database and migrations](#database-and-migrations)
- [Images](#images) · [Tests](#tests) · [How the main rules work](#how-the-main-rules-work) · [Security](#security)
- [Deployment](#deployment) · [Backup and recovery](#backup-and-recovery) · [Before launch](#before-launch-checklist)

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript | Supplied project template. Server components and server actions keep permission checks on the server. |
| Database | PostgreSQL with Drizzle ORM | Supplied template. Typed schema, SQL migrations in `drizzle/`. |
| Styling | Tailwind CSS 4 | Supplied template. Brand tokens are defined once in `src/app/globals.css`. |
| Auth | Built in: scrypt password hashes, database sessions, HttpOnly cookie | No third-party auth service to configure; nothing leaves your server. |
| Payments | Paystack (GHS) | Server-side verification plus signed webhooks. |
| Email / SMS | SMTP (nodemailer) / HTTP SMS gateway | Both optional; the site reports honestly when they are not configured. |
| Tests | Vitest + an HTTP smoke script | See [Tests](#tests). |

## Quick start

Requirements: Node.js 22+, PostgreSQL 14+.

```bash
npm install
cp .env.example .env            # then edit .env (at least DATABASE_URL)
npx drizzle-kit migrate         # creates the tables from drizzle/*.sql   (see note below)
npm run build && npm run start  # or: npm run dev
```

> `drizzle.config.json` contains the database URL used by drizzle-kit. Point it at the same database as `DATABASE_URL`.
> For quick local work you can use `npx drizzle-kit push` instead of `migrate`.

On first start the app inserts anything that is missing: default settings, the starter FAQs, the application options, and the first administrator (from `ADMIN_EMAIL` / `ADMIN_PASSWORD`). It never updates or deletes existing rows.

### Demo mode (switched off)

Demo mode is **off**: `demo.config.json` has `"enabled": false`. The site runs as the real site does: no sample accounts, no yellow banner, no payment simulation, and one-time links are only ever sent by email.

**With demo mode off there is no administrator until you create one.** Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the environment and restart: the account is created at the next start, and you can then remove the password from the environment. Password reset and beneficiary invitations also need `APP_URL` (and email) to be set.

While demo mode is off, the sample accounts and everything that belongs to them (memberships, the sample organisations, messages, access requests) are removed when the app starts, and the removal is written to the audit log. Nothing real is ever deleted: if a sample account has a payment that Paystack verified, or a sample organisation has enrolled a real person, the sample accounts are kept instead, locked so nobody can sign in, and taken out of the public directory.

To switch demo mode on for a demonstration, change `"enabled"` to `true` in `demo.config.json` (or set `SEED_DEMO=true` in the environment) and restart. That creates sample accounts which all use the password in that file:

| Role | Email |
| --- | --- |
| Administrator | `admin@demo.test` |
| Bronze member (Bonjour confirmed, WATT E-School pending) | `member@demo.test` |
| Approved, active affiliate with one beneficiary | `affiliate@demo.test` |
| Affiliate awaiting review | `pending-org@demo.test` |

In demo mode **and only while no Paystack key is set**, the payment status page offers "simulate success / failure" buttons, and one-time password links are shown on screen because no email can be sent. Sample memberships are complimentary, so no fake revenue is created. A yellow "Demo preview" banner shows on every page.

**Demo mode must never run on a public site, because the sample password is shown on the login page.** Safeguards:

- `demo.config.json` is ignored as soon as `APP_URL` is set, which every real deployment needs anyway.
- Demo mode is refused when `PAYSTACK_SECRET_KEY` is a live key.
- `SEED_DEMO=false` in the environment always switches it off.

Running the unit tests never creates, removes, locks or unlocks the sample accounts.

**Shown inside another website's page.** If the site is displayed inside another website's page (a frame, as website builders' preview panels often do), browsers refuse to keep the sign-in: a visitor who signs in or registers sees their dashboard once and is sent back to the login page on their next click. The site shows a short notice in that situation with a link to open it in its own tab. It never appears when the site is opened normally, and `DENY_FRAMING=true` (recommended in production) stops other sites framing it at all.

## Configuration

Secrets are environment variables (see `.env.example`, placeholders only). Everything a non-developer may need to change is in **Admin-Dashboard → Settings** and is stored in the database.

| Environment variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (required). |
| `APP_URL` | Public address, e.g. `https://foundation.wattprostudies.com`. **Required in production.** Without it, password-reset and invitation emails are switched off, because links in emails are never built from the visitor's request (which can be forged). Also used for Paystack callbacks. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | First administrator. Created once. Remove the password from the environment afterwards. |
| `PAYSTACK_SECRET_KEY` | Enables checkout, verification and webhooks. Without it payments stay *pending* and nothing is charged. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Email: password links, beneficiary invitations, receipts, reminders. |
| `ADMIN_NOTIFY_EMAIL` | Optional. Told when a member messages the Foundation. |
| `SMS_API_KEY`, `SMS_API_URL` | Optional SMS gateway. Default request format is Arkesel v2. Also needs a Sender ID and the switch in Settings. |
| `CRON_SECRET` | Protects the daily reminder job. |
| `TRUSTED_PROXY_HOPS` | Number of reverse proxies you run in front of the app (default `1`). Used to read the visitor's real address for rate limiting. |
| `DENY_FRAMING` | `true` adds `X-Frame-Options: DENY` (recommended in production). |
| `SESSION_SAMESITE` | Leave unset (`Lax`). `none` is only for previews embedded in an iframe. |
| `SEED_DEMO`, `DEMO_PASSWORD` | Override `demo.config.json`. `SEED_DEMO=false` forces demo mode off. Never `true` in production. |

**Settings editable by administrators:** whether volunteer registration is open, the minimum volunteer age and whether safeguarding checks are required; Bronze / Affiliate / Beneficiary fees, renewal policy, commencement date, reminder window, WhatsApp number, WATT / Bonjour / WATT E-School URLs, Donate button text, donation minimum and maximum, Paystack channels and public key, SMS sender ID and on/off. FAQs and the Application form's subscription options are edited in **Admin-Dashboard → Content**. Partnership proposals submitted at `/partnership` are reviewed in **Admin-Dashboard → Partnerships**.

### Paystack

1. Put the secret key in `PAYSTACK_SECRET_KEY` (test key first).
2. In the Paystack dashboard set the webhook URL to `<APP_URL>/api/paystack/webhook`.
3. Make a test payment. The status page must show **Payment verified**, and Admin → Payments must show the provider reference.

Marking a payment as paid, activating the membership and writing the audit entry happen in one database transaction: either all of it is saved or none of it, and notifications are sent only afterwards. A payment that arrives for a membership an administrator has since suspended or cancelled is recorded, but the membership is left as it is and flagged in the audit log for review.

How a payment is trusted: the browser's return from Paystack is never trusted. The server asks Paystack directly (`/transaction/verify`), and webhooks are accepted only with a valid `x-paystack-signature` (HMAC-SHA512 of the raw body). In both cases the amount and currency must match what was requested before a membership is activated or a donation recorded, and each reference is processed at most once.

### Renewal reminders

Members see a renewal notice on their dashboard inside the reminder window. To also send inbox / email / SMS reminders and mark lapsed memberships as expired, call the job once a day:

```bash
curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://YOUR-SITE/api/cron/reminders
```

Reminders go out at the configured window (default 30 days), then 7 days, 1 day and on expiry; each stage is sent once per term. Administrators can also run it from Admin → Overview.

The same call does the daily housekeeping: it re-checks pending payments with Paystack (so a payment still completes if both the webhook and the browser return were missed), closes checkouts abandoned for 48 hours, and deletes expired sessions, spent one-time links and old rate-limit counters. **Schedule it even if you do not use reminders.**

## Database and migrations

- Schema: `src/db/schema.ts`. Versioned SQL: `drizzle/`.
- Change the schema, then run `npx drizzle-kit generate --name what_changed` and commit the new SQL file. Apply with `npx drizzle-kit migrate`.
- **Read every generated migration before applying it.** Migrations here must only add (tables, columns with defaults, indexes). If a generated file contains `DROP` or a destructive `ALTER`, do not apply it: write an additive migration instead and back up first.
- Money is stored as whole pesewas (integers). Membership payments (`payments`) and donations (`donations`) are separate tables.
- The previous WordPress site's data is not touched or imported by this project. Importing existing members would be a separate, reviewed task.

## Images

There is one code base. "Demo mode" only adds sample accounts and a yellow banner; it has nothing to do with pictures.

Every picture the site shows is a file in `src/assets/images`, listed in `src/assets/images/index.ts`. Because they are imported there, the pictures are compiled into the application itself:

- they are in every build, with demo mode on or off;
- **the build stops with an error if a picture is missing or renamed**, so a site without its pictures cannot be deployed;
- nothing is loaded from another website;
- each picture's width and height are read from the file automatically.

Checks: `tests/images.test.ts` (every file is in the registry and used on a page; no picture depends on demo mode) and `scripts/check-images.py`, which can be pointed at any running copy, including the live site, and needs no sign-in.

| File | What it is | Where it came from | Used on |
| --- | --- | --- | --- |
| `header-logo.png` | Foundation emblem with wording | Foundation (current website) | Header, footer, browser tab |
| `about-logo.png` | Scholarship Program logo | Foundation (current website) | About Us |
| `home-background.jpeg` | Learners with a laptop; wheelchair user at a computer | Foundation (current website) | Homepage hero |
| `page-header-background.jpg` | Classroom banner | Foundation (current website) | Title banner of every inner page |
| `learners.jpeg` | Young learner with a laptop | Foundation (current website) | About Us |
| `foundation-partner.jpg` | Person in traditional dress | Foundation (current website), resized | Training Partner |
| `watt-partner.png`, `bonjour-banner.png`, `watt-eschool-banner.png` | Provider pictures and banners | Foundation (current website) | Training Partner |
| `bronze-membership.webp`, `affiliate-membership.png` | Membership graphics | Foundation (current website) | Membership pages, Training Partner |
| `volunteer-training.jpg` | Man in a Foundation polo shirt with a laptop | Foundation: the left-hand photograph of a three-picture banner on the current website, separated out unchanged | Our Volunteers (training section) |
| `volunteer-community.jpg`, `volunteer-learning.jpg` | **Illustrations**, not photographs | Created for this site with an AI image generator, in the brand colours | Our Volunteers |

The two illustrations stand in for photographs the Foundation does not have yet. To use real photographs of volunteers (with their permission), save them in `src/assets/images` under the same file names, update the `alt` text in `src/app/volunteer/page.tsx`, and change this table.

The pictures that came with the old WordPress theme (its gallery, "volunteers", events and the Cherito logo) are unrelated stock and are deliberately not in this project.

To replace any picture, save the new file in `src/assets/images` under the same name and rebuild. To add one, save the file there, add its two lines to `src/assets/images/index.ts`, and use it as `<Image src={IMG.name} alt="..." />`.

## Tests

```bash
npx vitest run                        # 62 tests: business rules, database integration, images, the demo switch
python3 scripts/check-images.py       # 5 checks: every picture on every public page (works on the live site too)
bash scripts/with-demo-copy.sh        # the checks that sign in as sample accounts, against a throwaway demo copy:
                                      #   e2e-smoke.py (81), check-links.py (37, or 43 with --external), check-images.py (5), nav-network.js (62, real browser)
```

Demo mode is off, so the checks that sign in as sample accounts cannot run against the site itself. `scripts/with-demo-copy.sh` creates an empty throwaway database, starts a second copy of the built site in demo mode on port 3100 with a random sample password, runs those checks against it, then stops it and deletes the database. Your own site, its settings and its database are not touched. Add `--external` to also check that the provider websites and videos respond.

- `tests/rules.test.ts`: pure rules: navigation order, dashboard links per role, membership periods, reminders, enrolment gating, directory visibility, access decisions, Paystack signature checks, password hashing, money parsing, form validation.
- `tests/integration.test.ts`: runs the real service functions against the database in `DATABASE_URL`: complimentary grants add no revenue; approving one platform never approves another; enrolment is blocked until the affiliate is approved and active; payments activate only on a matching amount and currency, exactly once; donations stay separate; reset links are single-use; rate limiting.
- `tests/images.test.ts`: every picture file is compiled in through the registry and used on a page, no page uses a loose picture address or another website's picture, no picture depends on demo mode, and the old theme's stock pictures are absent.
- `scripts/check-images.py`: against a running copy, every picture on every public page loads from this site, and all 14 files appear somewhere. Needs no sign-in or demo mode. Given two addresses it also checks both show the same pictures on every page: `python3 scripts/check-images.py http://localhost:3000 https://foundation.wattprostudies.com`.
- `tests/volunteers.test.ts`: the eight Foundation assignments are offered; an application stores every section of the form and creates no membership or payment; approval is refused until both checks are recorded; withdrawing and applying again starts a fresh review.
- `tests/hardening.test.ts` also covers the demo switch: it is off in this project, cannot be on for a real deployment, and switching it off removes the sample accounts and their records while deleting nothing real.
- `tests/hardening.test.ts`: failure cases: a payment whose processing fails half-way is rolled back and completes on retry; a payment arriving after an administrator's suspension does not lift it; housekeeping closes abandoned checkouts and expired sessions; organisation lists never load logo images.
- `scripts/e2e-smoke.py`: signs in as the demo accounts and calls the real server actions over HTTP: cross-origin (CSRF) rejection, cookies, redirects, members blocked from admin pages and admin actions, pending affiliates blocked from enrolling, the beneficiary invitation flow, settings changes appearing on public pages, pending / success / failed payment states.

- `scripts/check-links.py`: crawls the whole site four times (signed out, member, affiliate, administrator) and follows every link and image; checks that the old website's addresses redirect to the right new page, that `robots.txt`, the sitemap and the "page not found" page are right, that pages are compressed and cached correctly, and that rate limits follow the visitor's real network address and cannot be dodged with a faked `X-Forwarded-For` header. `--external` also checks that the provider websites and videos respond.
- `scripts/nav-network.js`: a real headless browser. Network: every page loads with no failed request, no call to any outside company and no broken image; page weight; a slow mobile connection; the connection dropping or the server failing while a form is being sent; scripts switched off or not yet loaded; a session expiring mid-use. Navigation: main menu, phone menu, keyboard, Back and Forward, "#section" links under the fixed header, sign-in and role redirects, and what Back shows after signing out. Needs a browser once: `npm i --no-save playwright-core && npx playwright-core install chromium-headless-shell`.

All of these create only tagged rows and delete them afterwards. Run them against a development database, never production.

## How the main rules work

**Three separate processes.** Membership, scholarship applications and learning-platform access never activate each other. The Application form records an application and never takes payment.

**Roles.** `member` or `admin`. An affiliate is a member account that owns an organisation record; a beneficiary is a member account with a beneficiary membership linked to an affiliate. Header links and every page and action are decided on the server (`requireMember`, `requireAdmin`, and ownership checks inside each action).

**Membership.** One record per person per category (Bronze, Affiliate, Beneficiary) with a funding type: *paid*, *affiliate-funded*, *complimentary* or *sponsored*. A membership becomes active only through a verified payment or an audited complimentary grant. The term comes from the renewal policy in Settings:
- *Membership year* (default, matching the previous site): runs to the day before the commencement date (default 1 January). Renewing an unexpired term adds the following year.
- *One year from payment*: twelve months from verification, or added to an unexpired term.

**Affiliates and beneficiaries.** Organisation applies (no fee) → administrator approves or rejects → approved organisation pays the affiliate fee → it may enrol beneficiaries. Enrolment is refused on the server unless the affiliate is approved *and* its membership is active. A beneficiary is created without a password and receives a one-time link to choose their own; the affiliate then pays the per-person fee to activate the membership.

**Learning-platform access.** One record per member *per platform* (`bonjour`, `watt_eschool`), each with its own status, notes and provider account reference:
`pending → approved → submitted → confirmed` (or `rejected` / `suspended`). A decision changes one platform only. "Confirmed" requires the administrator to record the provider account reference and tick that the provider has confirmed the account exists. Only a confirmed record shows an **Open** button, and it opens that platform's own URL from Settings.

**Volunteers.** The Volunteer Recruitment and Community Development Programme, following the Foundation's programme document and Volunteer Application Form. The Our Volunteers page carries the programme description, who can apply, the training provided and the form's sections A to G (personal information, education, professional background, interest and availability, digital skills, two references, declaration with a typed signature). Submitting it creates a free account (or uses an existing one); no membership or payment is involved. The minimum age (Settings, default 18) is checked against the date of birth. An administrator reviews each application in Admin → Volunteers: `pending → reviewing → approved` (or `declined` / `inactive`). With checks on (Settings, default on), approval is refused on the server until both references are recorded as checked and the Foundation's safeguarding requirements as met; this applies to every volunteer, because all are placed in communities and schools. Applicants follow their status, message the Foundation and can withdraw from their dashboard. Volunteers are never listed publicly. The eight assignments offered are edited in Admin → Volunteers; the other lists (expertise, areas of service, availability, digital skills, regions) are in `src/lib/content.ts`.

Volunteers recruit members and beneficiaries, but enrolment is unchanged: members join and pay on the website, and beneficiaries are enrolled by an approved affiliate. The site does not record which volunteer introduced whom.

**Messages.** Administrators message one member or a group; members can message the Foundation and see replies in their inbox. SMS is only attempted for members who consented, and the result shown is what actually happened (accepted by the SMS provider, failed, skipped, or not configured). Admin → Audit log also lists every email and SMS attempt.

## Security

- Passwords: scrypt with a per-password salt. Never stored, logged, emailed or shown in plain text.
- Sessions: random token in an HttpOnly cookie (`Secure` on HTTPS, `SameSite=Lax`); only its SHA-256 hash is stored. "Remember me" lasts 30 days, otherwise the browser session (12 hours at most). Password changes revoke all sessions.
- CSRF: every change is a Next.js Server Action, which rejects requests whose `Origin` does not match the site, combined with the SameSite cookie. The Paystack webhook is authenticated by signature instead.
- Authorisation: enforced on the server in every page, action and API route; hiding a link is never the only control.
- Rate limiting (stored in PostgreSQL): sign-in, registration, password reset, applications, donations, messages. Per-network limits are sized for shared connections such as a school computer lab; sign-in is also limited per account. Counters are keyed on hashes, never on what was typed.
- Forms are real POST forms that also work before JavaScript has loaded, so a password can never be sent in the address bar.
- Validation: all input is validated on the server with zod. Logo uploads are limited to 2 MB and checked by file signature (PNG / JPG / WebP).
- One-time links (reset and invitation) are stored hashed, expire, work once, and are never written to the delivery log.
- Audit log: sign-ins, payments, grants, approvals, access decisions, settings changes, exports.
- Privacy: YouTube loads only after the visitor presses play (youtube-nocookie.com). Organisations are listed publicly only with consent, approval and an active membership.

## Deployment

1. Provision PostgreSQL and a Node.js 22 host (a VPS with a process manager, or any Node platform). The app must be served over HTTPS.
2. Set the environment variables (`DATABASE_URL`, `APP_URL`, `ADMIN_*`, `PAYSTACK_SECRET_KEY`, `SMTP_*`, `CRON_SECRET`, `DENY_FRAMING=true`, `TRUSTED_PROXY_HOPS`). Leave demo mode off (`demo.config.json` already has `"enabled": false`) and do not set `SEED_DEMO` or `SESSION_SAMESITE`.
3. `npm ci && npx drizzle-kit migrate && npm run build && npm run start` (listens on port 3000; put it behind your HTTPS reverse proxy and forward `X-Forwarded-Proto` and `X-Forwarded-For`).
4. Schedule the daily reminder call (see above).
5. Sign in as the administrator, review **Settings** and **Content**, then work through the checklist below.
6. Health check for monitoring: `GET /api/health`.

To update: back up, `git pull`, `npm ci`, read and apply new migrations, `npm run build`, restart.

### Taking over the old website's domain

The previous WordPress site used addresses such as `/index.php/about-us/`. Bookmarks, search results and old emails still point at them, so `next.config.ts` redirects each one to the page that replaces it (permanently, so search engines update their listings). Old addresses with no equivalent go to the homepage rather than an error. The old site also had Silver, Gold and Platinum membership pages: those tiers are not offered here, so they lead to Join Membership.

`/robots.txt` keeps dashboards, payments and password links out of search engines, and `/sitemap.xml` lists the public pages (add new public pages to `src/app/sitemap.ts`; the link checker fails if one is missing). After switching the domain over, run `python3 scripts/check-links.py https://foundation.wattprostudies.com --external` and `python3 scripts/check-images.py https://foundation.wattprostudies.com`.

If a page cannot be loaded, visitors see a plain explanation with a way onward instead of a technical error: `not-found.tsx` (address does not exist), `error.tsx` (a page failed) and `global-error.tsx` (the whole site is unavailable, e.g. the database cannot be reached).

## Backup and recovery

Everything that matters is in PostgreSQL (accounts, memberships, payments, donations, applications, messages, settings, FAQs, uploaded logos, audit log). The pictures in `src/assets/images` are part of the code.

```bash
# Daily backup (keep at least 14 days, and a copy on a different machine or provider)
pg_dump --format=custom --no-owner "$DATABASE_URL" > nbf-$(date +%F).dump

# Restore into a new, empty database
createdb nbf_restore
pg_restore --no-owner --dbname=postgresql://USER:PASSWORD@HOST:5432/nbf_restore nbf-2026-01-31.dump
```

Recovery steps: restore the latest dump into a new database → point `DATABASE_URL` (and `drizzle.config.json`) at it → `npx drizzle-kit migrate` → start the app → check `/api/health`, sign in, and compare Admin → Overview with your last known figures. Payments made after the backup can be re-checked against the Paystack dashboard using the references in Admin → Payments; opening `/payment/<reference>` re-verifies a pending payment with Paystack.

Practise a restore at least once before launch, and keep the environment variables (especially `PAYSTACK_SECRET_KEY`) in a password manager, not only on the server.

## Before-launch checklist

- [x] **Images.** Decided: the pictures shown in the preview are the ones to ship, including the classroom banner used at the top of inner pages (the original brief described a black-and-white portrait of three girls there; to switch, replace `src/assets/images/page-header-background.jpg`). See [Images](#images).
- [ ] **Volunteer pictures.** Two pictures on Our Volunteers are illustrations. Replace them with real photographs of volunteers when you have them and have their permission. Confirm the Foundation is content for the man photographed in the Foundation polo shirt to appear on that page.
- [ ] **FAQs.** Six answers are marked "needs Foundation confirmation" (what the Foundation's name stands for, who founded it and when, funding, NGO status, the share of donations reaching learners, cancellation). Their public text is neutral; the previous site's wording is stored beside each one in Admin → Content for review. Confirm, edit and untick.
- [ ] **Application options.** The five subscription options are marked "to be confirmed". Confirm fees, certificate terms and eligibility in Admin → Content.
- [ ] **Fees and renewal policy** in Settings match what the Foundation has agreed.
- [ ] **Terms of Use and Privacy Policy** are working drafts describing how the site behaves. Have them reviewed.
- [ ] **Volunteers.** (1) The programme text says volunteers mobilise schools and corporate organisations to join membership, but Affiliate membership is open only to NGOs and community-based organisations: decide how schools and companies join. (2) Supply the Volunteer Recruitment Policy, Code of Conduct and safeguarding policy named in the declaration, so they can be published or linked. (3) Say whether placements carry an allowance or expenses and how long they last; the site says nothing either way. (4) The form offers Certificate and Diploma although the text asks for a college degree or equivalent experience: all six qualifications are accepted and the reviewer decides. (5) Confirm that volunteers never collect fees or donations (stated on the page and in the Terms). (6) Volunteer applications hold personal data (date of birth, home address, referees): confirm the Foundation's data-protection registration and how long applications are kept. (7) Take down the old site's "Our volunteers" page, which shows placeholder people from the theme.
- [ ] **Old site.** Confirm the Silver, Gold and Platinum membership tiers shown on the old site are discontinued (their addresses now lead to Join Membership), and that nothing else from the old site still needs a home.
- [ ] **Footer.** Fundraising Campaign and Gallery are left out because there is no content for them yet. Add the pages, then the links (`EXPLORE` in `src/components/site-chrome.tsx`).
- [ ] Paystack live key and webhook set; one real low-value payment and one donation verified end to end.
- [ ] SMTP working: request a password reset and receive it.
- [ ] SMS (optional): sender ID registered with the provider, test message received. Confirm your provider's API matches the default request format or set `SMS_API_URL`.
- [x] Demo mode switched off (`demo.config.json` has `"enabled": false`; no yellow banner, no sample accounts).
- [ ] A real administrator created with `ADMIN_EMAIL` and `ADMIN_PASSWORD`, `DENY_FRAMING=true`, `APP_URL` set, `TRUSTED_PROXY_HOPS` correct, daily job scheduled, backups scheduled and one restore practised.
