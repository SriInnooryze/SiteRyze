# SiteRyze AI

AI website builder and lightweight CMS. Stage 1 (Foundation): sign-in, one workspace per
business, site/page/section storage with versions, media upload, two sample layouts and a
private draft preview.

## Stack

| Part | Tech | Folder |
| --- | --- | --- |
| Dashboard, preview, public sites | Next.js, Tailwind, Zustand, TanStack Query | `apps/web` |
| API | Node.js, Express, TypeScript, Zod, Prisma | `apps/api` |
| Database | PostgreSQL | `apps/api/prisma` |
| Section schemas + layouts | Zod (shared by API and web) | `packages/shared` |
| AI service (Stage 2 first draft) | Python, FastAPI | `services/ai` |

## First-time setup

Needs Node.js 20+. No Postgres or Docker install required.

```powershell
npm install
copy apps\api\.env.example apps\api\.env
copy apps\api\.env.test.example apps\api\.env.test
copy apps\web\.env.example apps\web\.env.local
```

Put a random value in `JWT_ACCESS_SECRET` in `apps/api/.env`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

For the AI first draft (optional; needs Python 3.11+):

```powershell
cd services\ai
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
copy .env.example .env
cd ..\..
```

Put the same random value in `AI_SERVICE_KEY` in both `services/ai/.env` and `apps/api/.env`,
and set `AI_SERVICE_URL="http://localhost:8000"` in `apps/api/.env`. Then run `npm run db:seed`
again so the layouts know which sections list your services.

## Every day

Three terminals, from the repo root:

```powershell
npm run db:local      # 1. Postgres on localhost:5433 (keep open)
npm run dev:api       # 2. API on http://localhost:4000
npm run dev:web       # 3. App on http://localhost:3000
```

For AI drafts, a fourth terminal:

```powershell
cd services\ai; .venv\Scripts\python -m uvicorn app.main:app --port 8000
```

If `db:local` warns that the `siteryze` database is not UTF-8 (older installs on Windows),
stop the API and run `npm run db:convert-utf8` once. It copies your data into a UTF-8
database (so ₹ and non-English text work) and keeps the old one as a backup.

**Using a PostgreSQL installed on your laptop instead** (port 5432, a Windows service): create
the user and databases once with `scripts/create-local-db.sql` (it asks for the `postgres` admin
password; if you have lost it, `scripts/reset-postgres-password.ps1`, run as administrator, sets a
new one). Then change `5433` to `5432` in `DATABASE_URL` in `apps/api/.env` and `apps/api/.env.test`.
You no longer need `db:local`; `demo:start` reads the port and uses your server.

```powershell
& "C:\Program Files\PostgreSQL\19\bin\psql.exe" -U postgres -h localhost -p 5432 -f scripts/create-local-db.sql
```

The first time only, after `db:local` is running:

```powershell
npm run db:migrate    # create tables
npm run db:seed       # load the layouts
```

Then open http://localhost:3000, create an account, create a site, edit it and publish.
The published site is live at http://YOUR-SUBDOMAIN.localhost:3000 (browsers send any
`*.localhost` address to your own machine, so no setup is needed). It also works at
http://localhost:3000/s/YOUR-SUBDOMAIN.

## Demo

The step-by-step script (what to click and say, and what to do if something goes wrong) is
in [DEMO.md](DEMO.md). One terminal, from the repo root, runs everything on this laptop:

```powershell
npm run demo:start -- --reset
```

It starts the database, AI service, API and web app (skipping any already running), brings
the tables up to date, recreates the demo businesses, then checks what the audience will see
and opens each demo page once so none is slow on stage. It ends with "Ready for the demo" or a
list of what to fix. Keep the window open: enquiry alert emails appear there. Ctrl+C stops
everything it started. Each part's output is in `.demo-logs/`. Leave out `-- --reset` to keep
what you did in a rehearsal; `npm run demo:check` only runs the checks.

Everything runs on `localhost`, nothing is deployed. Run it once with the internet on before
the demo day (installs and first page builds); the demo itself has not been tried offline.

`npm run demo:reset` on its own (with `db:local` running) recreates the businesses. It creates the brief's two demo businesses on the local database: **Apex Hydraulics**
(industrial supplier, B2B) and **Pulse Fitness Studio** (fitness studio, B2C). Each has an
owner login, its business answers already filled in for the AI draft form, and a published
ready-made site at http://apex-hydraulics.localhost:3000 and
http://pulse-fitness.localhost:3000 to fall back on. Logins are written to
`apps/api/.demo-login.txt` (git-ignored). Run it again before each demo to start clean; it
only touches these two businesses and refuses to run against a non-local database.

The businesses (and the fitness coaches' names) are fictional. Like a real owner's site,
theirs show only what the owner gave: testimonials, numbers and prices stay hidden.

Photos come from `apps/api/demo-photos/<address>/`: free Unsplash photos for now, with
credits in `apps/api/demo-photos/README.md`. Replace them with your own (same file names) and
run `npm run demo:reset` again.

Demo flow for each business (the brief's checklist): sign in → New website (address
`apex-live` / `pulse-live`) → Write a first draft → edit text, photos and colours → preview on
desktop and mobile → Review & publish → submit an enquiry on the live site → see it under
Enquiries (and the alert email in the API terminal) → change something and publish again.

## Tests

```powershell
npm test
```

Runs against the separate `siteryze_test` database (reset on every run). Covers login and
token refresh, that two businesses cannot see each other's sites or media, that a
`businessId` sent in a request body is ignored, that drafts stay private until published,
that fake image files are rejected, and that AI drafts drop invented facts, respect the daily
limit, save nothing and cannot touch another business's site.

The AI service has its own tests: `cd services\ai; .venv\Scripts\python -m pytest`.

## How it fits together

- **Tenant rule.** Every business-owned table has `businessId`. Services take it from the
  verified access token (`authOf(req)`), never from the request body. Another business's id
  returns 404, as if it did not exist.
- **Login.** Short-lived access token in memory, refresh token in an httpOnly cookie,
  rotated on each refresh. Reusing an old refresh token logs that user out everywhere. The
  web app's axios interceptor refreshes once on a 401 and replays the request.
- **Content.** A site's pages are JSON validated by `siteContentSchema`
  (`packages/shared/src/sections.ts`). Every save creates a new `SiteVersion`;
  `draftVersionId` points at the latest. Publishing only sets `publishedVersionId`, and the
  public endpoint reads only that, so a draft can never go live by accident.
- **Placeholders.** Layout starter content is marked `placeholder: true`. The preview shows
  it with an "Add your …" badge; the public site hides it. Facts are never pre-filled.
- **Media.** JPG, PNG or WebP only, checked by file signature, 5 MB limit. Stored on local
  disk behind `StorageDriver` (`apps/api/src/storage`) so S3 can be swapped in later.

- **Logo.** One logo per business (`Business.logoMediaId`), shown in every site header.
  The owner uploads it on the dashboard, or imports it from LeadRyze CRM branding
  (`POST /api/business/logo/import-crm`). The import goes through
  `src/integrations/leadryze.ts` and runs the same image checks as an upload. It needs
  `Business.crmTenantId` set and `LEADRYZE_API_URL` / `LEADRYZE_API_KEY` in `.env`;
  without them it returns 400 / 501.

- **Live site.** `apps/web/src/proxy.ts` sends `name.localhost:3000` (later
  `name.siteryze.com`) to `app/s/[subdomain]/[[...slug]]`, a server-rendered page that
  fetches only the published version. Unpublished or unknown sites return 404.
- **Enquiries.** The live form posts to `POST /api/public/sites/:subdomain/enquiries`. The
  business is taken from the subdomain, not the form. A hidden honeypot field drops bots,
  and each visitor IP may send 5 enquiries per site per 10 minutes (in memory for now;
  needs Redis with more than one server). Owners read them at `/enquiries`.
- **Enquiry alerts.** Each new enquiry also emails the owner (`modules/enquiries/enquiryAlerts.ts`),
  with Reply-To set to the visitor so the owner can just reply. Per site, in Site settings:
  on/off (`Site.alertsEnabled`, on by default), a "send to" address (`Site.alertEmail`; empty =
  every owner's sign-in email) and "Send a test email". The email is sent after the visitor's
  request finishes, so a slow or broken mail server never fails or delays an enquiry. Visitor
  text is HTML-escaped and kept out of the subject's line breaks. Mail goes through
  `src/mail`: `MAIL_DRIVER="console"` (default) prints emails in the API terminal;
  `MAIL_DRIVER="smtp"` with `SMTP_URL` and `MAIL_FROM` sends real email through any provider
  that offers SMTP (Amazon SES, Resend, Brevo, Zoho, Google Workspace…).
- **Password reset.** "Forgot password?" on the login page emails a link
  (`modules/auth/passwordReset.ts`). The answer is the same whether or not the email has an
  account, and the email is sent after the response. The link's token is random, stored only
  as a SHA-256 hash, works once for 30 minutes, and asking again cancels older links. It sits
  in the URL fragment (`/reset-password#token=...`), so it never reaches a server log or a
  Referer header, and the page removes it from the address bar. Saving a new password revokes
  every refresh token (signed out everywhere) and signs the owner in. Limits: 3 emails per
  address and 10 requests per IP per hour (in memory, like the enquiry limit), and 30 uses of
  reset links per IP per 15 minutes.
- **Sign-in limits.** After `LOGIN_FAILS_PER_EMAIL` (default 10) wrong passwords in 15 minutes
  an account is locked for the rest of that window, even for the right password, so guessing
  gets nowhere. A successful sign-in or a password reset clears it. One IP may fail
  `LOGIN_FAILS_PER_IP` (default 50) times across all accounts, and create
  `SIGNUPS_PER_IP_PER_HOUR` (default 10) accounts. In memory: needs Redis with more than one
  server, and when everyone shares one office IP the IP limits may need raising.

- **Review and publish.** "Publish" (in the editor, or from Site settings) saves, then opens a
  review: what each page shows, which sections stay hidden until filled in, and notes worth a
  look (no enquiry form, an empty page, little text for Google). Nothing there blocks
  publishing; the owner's approval does. They tick "I've read every page", plus "these facts
  are true" when testimonials, key numbers, pricing, team or location are visible
  (`reviewSite` in `packages/shared/src/review.ts`). `POST /api/sites/:id/publish` needs
  `{ versionId, savedAt, approved: true }` and publishes only if the draft is still exactly
  that one; an autosave or newer save in between returns 409 `DRAFT_CHANGED`. Who approved
  and when is stored on the version and shown in History.
- **Editor safety net.** Undo/redo (Ctrl+Z, Ctrl+Y) for every change; typing in one field
  is grouped into one step. Changes autosave 3 seconds after you stop. Autosaves update the
  current unpublished draft instead of adding a version each time (one version per 10-minute
  editing session); the live version is never changed. "Save" still adds a version on purpose.
- **Section types.** Banner, Cards, About, Gallery, Key numbers, Testimonials, Pricing, FAQ,
  Call to action, Location & hours, Team, Process steps, Enquiry form. Quotes, prices,
  numbers and people start empty: the product never invents facts, and empty lists are
  hidden on the live site.
- **Layouts and styles.** Six starter layouts, one per starting industry in the brief:
  Industrial supplier, Engineering services, Consulting / IT (B2B); Fitness studio,
  Training / education, Salon / local services (B2C). Each has 2 or 3 style directions
  (colours, font, corners, banner style and a writing tone), picked when the site is created; the tone
  becomes the AI draft's starting tone. "Recommended" appears only when the industry typed at
  sign-up matches a layout (`suggestLayoutKey`). Layouts live in
  `packages/shared/src/layouts.ts` and are copied to the Layout table by `npm run db:seed`.

- **Banner styles.** `theme.hero` picks how the first banner looks: `split` (light, photo beside the
  text), `photo` (the photo fills the banner, darkened behind the text) or `band` (a solid colour
  band with the photo overlapping below). Each style direction sets one; owners can switch under
  Style → Banner style. Sites saved before this have no value and show `photo`.
- **Look.** The dashboard and editor use LeadRyze's palette and fonts (Ryze teal `#009EB5`,
  Plus Jakarta Sans headings, Inter text) so the InnooRyze products look like one family. Sparkle
  icons appear only on AI features. Published sites use flat colour: no blurred shapes or
  gradient badges.
- **Custom form fields.** Each enquiry form has its own field list: short text, long text,
  email, phone, number, date, dropdown and checkbox, each with a label, required switch
  and optional hint. `checkAnswers` in `packages/shared/src/formFields.ts` checks answers
  in the browser and again on the server against the *published* form. Name, email, phone,
  company and message also fill their own columns; other answers are kept in
  `Enquiry.answers` with the label shown at the time. Forms saved in the old format
  (plain field names) are converted when read (`normalizeContent`).

- **Site settings** (`/sites/:id/settings`): rename, change web address (the old one stops
  working at once), unpublish (offline, nothing deleted), duplicate into a draft-only copy,
  and delete (type the address to confirm; removes versions and enquiries, keeps images).
  Address fields check availability as you type (`GET /api/sites/address-check`).

- **SEO.** Each live site serves `/sitemap.xml`, `/robots.txt` and `/favicon.svg` (a letter
  icon when there is no logo). Pages get a title, description, canonical URL and social
  previews (Open Graph / Twitter). The home page includes Google structured data
  (LocalBusiness) built only from facts the owner entered. The dashboard is `noindex`.
  `packages/shared/src/seo.ts` decides titles, descriptions, share images and the editor's
  SEO checklist, so the editor previews match what Google and WhatsApp show.

- **AI first draft** (Stage 2). The owner answers a few questions (what you do, customers,
  services, area, what makes you different, goal, tone, contact details), from the new-site
  dialog or the editor's AI draft button. The answers are kept in `Business.details.facts`.
  `packages/shared/src/aiDraft.ts` lists the only text the AI may write (banner, intros,
  service descriptions, about text, call-to-action, form text, Google title and description)
  and applies the reply with checks: service names are the owner's own; prices, quotes,
  numbers, FAQ, gallery and hours are never AI slots; any text with a number, price or claim
  ("certified", "since", "best"…) the owner did not write is dropped and listed for them;
  contact details are copied by code into a Contact section. The API (`modules/ai`) calls
  `services/ai` with a shared key and returns the draft *unsaved*; the editor loads it as one
  undoable change, so nothing goes live until Publish. Limits per business:
  `AI_DRAFTS_PER_DAY` (default 5) and `AI_MONTHLY_TOKEN_LIMIT` (default 200,000), tracked in
  `AiUsage`, one draft at a time. Writers, set by `AI_PROVIDER` in `services/ai/.env`:
  - `fake` (default): a stand-in that only rearranges the owner's answers, no cost (the
    editor says "Practice mode").
  - `claude`: real drafts from Claude (`claude-opus-5-5`, effort low; change with
    `ANTHROPIC_MODEL` / `ANTHROPIC_EFFORT`). Needs `ANTHROPIC_API_KEY`, or a one-time
    `ant auth login`. The reply comes back in a fixed JSON shape, and only requested slots,
    cut to their length, are kept; the API's fact checks still run on every reply.
    Restart the AI service after changing `.env`.
  The rules every writer gets are in `services/ai/app/prompt.py`.

## API module pattern

Each module in `apps/api/src/modules/<name>/` has `*.validation.ts` (Zod), `*.service.ts`
(business logic + Prisma), `*.controller.ts` (HTTP in/out) and `*.routes.ts`. The model
lives in `prisma/schema.prisma`.

## Not done yet

- Stage 2: approve the AI provider (a Claude writer is built and off by default; set
  `AI_PROVIDER="claude"` and a key to switch it on). Confirm the real per-business limits and price per token, then
  fill `AiUsage.costEstimate`.
- Stage 3: chat edits are built ("Ask AI to change this section" in the editor, `/v1/rewrite`
  in the AI service, rules in `packages/shared/src/aiRewrite.ts`). In practice mode they can
  only make text shorter; any other request needs the AI provider switched on. Limit:
  `AI_REWRITES_PER_DAY` (default 40) per business, sharing the monthly token allowance.
- Stage 4 production: wildcard DNS and SSL for `*.siteryze.com`, hosting, and the email
  provider for enquiry alerts (alerts are built; pick a provider, set `MAIL_DRIVER="smtp"`,
  and set up SPF/DKIM for the `MAIL_FROM` domain so alerts don't land in spam).
- LeadRyze link: confirm the LeadRyze endpoint and auth for fetching a tenant logo, and
  how a SiteRyze business gets linked to its LeadRyze tenant (`crmTenantId`).
- Open decisions: hosting, storage (S3), Redis, rate limiting.
