# Indexingo

**Technical SEO audits, backlink monitoring, and Google Search Console insights in one workspace.**

Indexingo is a Next.js application for checking URL-level technical SEO signals, monitoring backlink placements, managing community backlink submissions, and reviewing Google Search Console indexing information for properties a user is authorised to access.

- **Live application:** https://indexingo.vercel.app
- **Repository:** https://github.com/Indexingo/Indexingo
- **Primary branch:** `main`

> Indexingo provides diagnostics and workflow tools. It does not submit ordinary URLs to Google, control search-engine decisions, or guarantee crawling, indexing, rankings, traffic, or backlink value.

---

## Contents

- [What Indexingo does](#what-indexingo-does)
- [Technology](#technology)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Google Search Console integration](#google-search-console-integration)
- [Supabase and database setup](#supabase-and-database-setup)
- [Main application areas](#main-application-areas)
- [Scheduled backlink rechecks](#scheduled-backlink-rechecks)
- [Security and privacy notes](#security-and-privacy-notes)
- [Development commands](#development-commands)
- [Project structure](#project-structure)
- [Known limitations](#known-limitations)
- [Contributing](#contributing)
- [Support](#support)

## What Indexingo does

### Technical URL audits

- Accepts lists of HTTP/HTTPS URLs for technical checks.
- Checks page-level signals such as HTTP response status, page title, meta description, H1, canonical URL, robots directives, and robots.txt information.
- Can check whether a specified destination URL is linked from an audited page and report backlink details such as anchor text, link relation, and link type.
- Supports importing URL lists from text/CSV-style files and exporting audit results as CSV.

### Google Search Console

- Connects a Google account through OAuth.
- Lists Search Console properties available to that account.
- Uses Google's URL Inspection API to retrieve the latest available indexing information for URLs in an authorised property.
- Displays information such as Google's verdict, coverage state, Google-selected canonical URL, and last crawl time when returned by Google.

### Backlink workflows

- Provides backlink categories and structured submission forms.
- Supports community submissions that enter a moderation workflow before publication.
- Includes public backlink listings and backlink monitoring workflows.
- Provides administrative pages for reviewing submissions and managing platform activity.

### Workspace and account features

- Provides account, profile, and security areas.
- Supports saved audit records through the account API.
- Includes an administrator area with server-side access checks.
- Includes public information pages, guides, FAQs, and site navigation.

## Technology

| Area | Technology |
| --- | --- |
| Application framework | Next.js 15 (App Router) |
| UI | React 19, TypeScript |
| Authentication and database | Supabase Auth, Supabase Postgres |
| Supabase integration | `@supabase/ssr`, `@supabase/supabase-js` |
| Google integration | Google OAuth 2.0, Search Console API |
| Hosting configuration | Vercel |
| Scheduled jobs | Vercel Cron |
| Language | TypeScript |

## Getting started

### Requirements

- Node.js compatible with the installed Next.js 15 release.
- npm (or another compatible package manager).
- A Supabase project for authentication and database-backed features.
- Google Cloud OAuth credentials if you want to use Search Console integration.

### 1. Clone the repository

```bash
git clone https://github.com/Indexingo/Indexingo.git
cd Indexingo
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a local `.env.local` file using `.env.example` as the reference:

```bash
cp .env.example .env.local
```

Fill in the values for the services you have configured. Never commit `.env.local` or real credentials.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Create a production build

```bash
npm run build
npm run start
```

## Environment configuration

The repository includes an `.env.example` file. The variables below are configuration names, not credentials. Set real values in your local environment or hosting provider's environment-variable settings.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public application URL used by integrations. |
| `NEXT_PUBLIC_SITE_URL` | Canonical website URL used for metadata and site URLs. |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable client key. |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret key. Never expose it to browser code. |
| `CRON_SECRET` | Secret used to protect the scheduled backlink recheck endpoint. |
| `GOOGLE_CLIENT_ID` | Google OAuth web application client ID. |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret. Keep server-side only. |
| `INDEXINGO_SESSION_SECRET` | Random secret used for OAuth state signing and token encryption. Use at least 32 characters. |
| `INDEXINGO_ADMIN_EMAILS` | Comma-separated allowlist of administrator email addresses. |
| `NEXT_PUBLIC_GTM_ID` | Optional Google Tag Manager container ID. |
| `NEXT_PUBLIC_GA4_MEASUREMENT_ID` | Optional GA4 measurement ID for the configured analytics integration. |

**Secret-handling rules**

- Do not commit real API keys, OAuth secrets, database secrets, session secrets, or cron tokens.
- Do not add a `NEXT_PUBLIC_` prefix to server-only secrets.
- Configure production and preview values separately in Vercel when appropriate.
- Redeploy the relevant Vercel environment after changing environment variables.
- Keep administrator allowlist entries limited to accounts controlled by the site owner.

The admin setup guide also documents the server-side service-role credential used by the backlink moderation workflow. Follow [docs/ADMIN_ACCESS_SETUP.md](docs/ADMIN_ACCESS_SETUP.md) and keep that credential private.

## Google Search Console integration

To configure Search Console:

1. Create or select a Google Cloud project.
2. Enable the Google Search Console API.
3. Configure the OAuth consent screen and authorised test users if the app is in testing mode.
4. Create an OAuth client with application type **Web application**.
5. Add this authorised redirect URI:

   `https://indexingo.vercel.app/api/google/callback`

6. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `INDEXINGO_SESSION_SECRET`, and the public app URL in the deployment environment.
7. Redeploy, open the workspace, and connect the Google account that has access to the required Search Console property.

The integration requests the read-only `webmasters.readonly` scope. See [docs/GOOGLE_SEARCH_CONSOLE_SETUP.md](docs/GOOGLE_SEARCH_CONSOLE_SETUP.md) for the full setup and limitations.

## Supabase and database setup

Indexingo uses Supabase for authentication and database-backed features.

1. Create or select the Supabase project.
2. Configure the public project URL and publishable key in the environment.
3. Apply the SQL migrations in `supabase/migrations/` to the intended database, in chronological order.
4. Configure the required storage buckets, policies, and administrator permissions described by the migrations and setup documentation.
5. Test authentication, account access, public listing visibility, and administrator workflows before production use.

Do not run migrations against a production database without reviewing the SQL and taking an appropriate backup. Supabase row-level security and server-side authorisation are important parts of the application's access model.

## Main application areas

| Route | Purpose |
| --- | --- |
| `/` | Technical URL audit workspace |
| `/workspace` | Main workspace and Google Search Console connection flow |
| `/account` | Account area |
| `/account/profile` | Profile settings |
| `/account/security` | Account security |
| `/backlinks` | Backlink information and workflows |
| `/backlink-submit` | Submit a backlink listing for review |
| `/backlink-listings` | Backlink listing pages |
| `/directory` | Public directory |
| `/indexnow` | IndexNow information and submission workflow |
| `/integrations` | Integration information |
| `/admin/login` | Administrator sign-in |
| `/admin` | Administrator area |

Some pages and actions require authentication, configured environment variables, database migrations, or the appropriate administrator permissions.

## Scheduled backlink rechecks

The repository's `vercel.json` configures a Vercel Cron job for:

- Endpoint: `/api/cron/backlink-recheck`
- Schedule: `0 2 * * *` (daily at 02:00 UTC, according to Vercel Cron scheduling)

Set a strong `CRON_SECRET` in the deployment environment. Confirm the cron configuration and execution logs in Vercel after deployment.

## Security and privacy notes

- Supabase-backed access should be protected by row-level security and server-side authorisation.
- Administrator access checks the signed-in account against the configured email allowlist and the administrator role membership.
- Keep OAuth tokens and server secrets out of browser JavaScript and source control.
- Analytics loading is subject to the site's analytics-consent choice.
- Review the Privacy Policy and Terms of Use before changing data collection, retention, public profile, or submission behaviour.
- Use only Google properties and websites that you own or are authorised to manage.
- Treat audit and indexing data as diagnostic information, not a promise of search-engine outcomes.

For administrator configuration, read [docs/ADMIN_ACCESS_SETUP.md](docs/ADMIN_ACCESS_SETUP.md).

## Development commands

```bash
# Start local development
npm run dev

# Create an optimised production build
npm run build

# Run the production server locally
npm run start
```

## Project structure

```text
app/                  Next.js App Router pages and API routes
components/           Shared UI and client-side components
docs/                 Setup and operational documentation
lib/                  Shared application logic and Supabase helpers
public/               Static assets
supabase/migrations/  Database schema and policy migrations
.env.example          Environment variable reference
middleware.ts         Request middleware and access checks
next.config.ts        Next.js and response-header configuration
vercel.json           Vercel Cron configuration
```

## Known limitations

- Technical checks do not force search engines to crawl or index a page.
- Google URL Inspection only works for properties accessible to the connected Google account.
- Google's URL Inspection API has its own quotas. A technical audit of many URLs does not mean every URL can also be inspected by Google.
- Third-party backlink URLs cannot be inspected through a Search Console property unless the connected account has access to that property.
- Google may change indexing decisions independently of Indexingo.
- The bulk audit documentation describes a browser-session workflow: results are exportable, but a run is not a durable server-side job and does not continue after the page is closed.

## Contributing

Contributions and improvements are welcome.

1. Review the existing implementation and related documentation before changing behaviour.
2. Keep changes focused and consistent with the current TypeScript and Next.js architecture.
3. Do not commit secrets, user data, generated credentials, or production database exports.
4. Review security, consent, access-control, and database implications for changes that touch those areas.
5. Run `npm run build` before proposing or deploying a change.

For substantial changes, include a clear description of the problem, implementation, and any required environment or migration updates.

## Support

For project questions or support, contact:

- **Email:** [indexingosupport@gmail.com](mailto:indexingosupport@gmail.com)
- **Website:** https://indexingo.vercel.app

---

© Indexingo. All rights reserved.
