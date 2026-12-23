# Indexingo authentication and privacy environment

This document describes the authentication and account-privacy changes committed to the `main` branch and the Supabase migrations applied to project `gihuazxxogovhziixrvc`.

## Existing architecture retained

- Next.js App Router, React and TypeScript.
- Supabase Auth for email/password and Google OAuth.
- `@supabase/ssr` browser/server clients and the existing PKCE callback.
- Existing `profiles`, `admin_memberships`, database relationships and Row Level Security.
- Existing administrator allowlist and owner/admin role checks.

The existing authentication flow was extended rather than replaced.

## Brand assets

- `public/Indexingo.png` is the canonical PNG asset used for the site icon metadata and the signup OTP email header.
- The legacy `app/icon.svg` file-based icon is removed so it cannot override the PNG icon configured in root metadata.

## Account routes

| Route | Behaviour |
| --- | --- |
| `/account` | Sign-in, create account, profile and account entry point |
| `/login` | Redirects to the sign-in view on `/account` |
| `/signup` | Redirects to the registration view on `/account` |
| `/forgot-password` | Opens the password recovery form |
| `/reset-password` | Opens the recovery-session password update form |
| `/verify-email` | Opens the verification resend state |
| `/account/security` | Password change, TOTP MFA enrollment/removal, recent session history and global sign-out |
| `/account/mfa` | TOTP challenge for accounts with a verified second factor |
| `/account/privacy` | Member privacy-request centre |
| `/auth/callback` | PKCE code exchange, safe local redirect and OAuth consent-event recording |

Authentication and account routes are excluded from crawling. Profile, security and privacy pages require an authenticated session at the middleware layer; database access remains subject to RLS.

## Implemented controls

- Shared password policy: 12–128 characters, uppercase, lowercase, number and special symbol.
- Password confirmation on registration and password recovery.
- Live strength indicator and accessible requirement list.
- Generic registration and credential error messaging.
- Explicit Terms of Use and Privacy Policy acknowledgement for new registration and Google authentication.
- Google OAuth scopes limited to `openid email profile`.
- Email/password signup requires a six-digit Supabase email OTP. The account page calls `verifyOtp({ email, token, type: "email" })`, creates the session only after verification, then ensures the user profile and records app-observed session activity.
- Unverified email/password signups remain in the verification step; users can request a replacement signup code through Supabase Auth resend. Google OAuth remains a separate verified-provider flow.
- OAuth callback validates the redirect as a relative local path, exchanges the PKCE code server-side and applies no-store/noindex headers.
- Supabase Auth creates and manages password hashes and sessions; no custom password hashing is introduced.
- Existing global sign-out action remains available in account security.
- Middleware protects account profile, security, privacy and MFA routes; it redirects accounts with enrolled TOTP factors to the AAL2 challenge before protected account/workspace/admin routes.
- TOTP MFA enrollment, challenge, verification and factor removal are implemented using Supabase Auth.
- Recent browser-session activity is recorded in `account_sessions` under user-scoped RLS. This is app-observed activity, not a provider-authoritative inventory of every live refresh token.
- An authenticated JSON data export is available from `/account/privacy` and `/api/account/data-export`; it includes the account-owned records listed in the route allowlist and warns if a table cannot be read or exceeds the export cap.
- Owner/admins can run a read-only erasure-impact preflight from `/admin/privacy-requests`; it reports user-owned data and restrictive foreign-key references but does not modify or delete records.
- New consent events and personal-data requests use RLS and user ownership checks.
- Members can read only their own consent events; direct consent-event inserts are revoked. Google consent is recorded through a narrowly scoped RPC that derives the user from `auth.uid()`, and email signup uses the Auth-user trigger.
- Members cannot write review status or internal admin notes to privacy-request records.
- Password changes request global Supabase sign-out to revoke refresh-token sessions. Already-issued access tokens may remain valid until their normal expiry.
- Owner/admin privacy review functions check the existing active owner/admin membership and add status changes to `platform_audit_logs`.

## Database changes applied

The following migrations have been applied to the existing Supabase project and their version identifiers match the migration filenames:

- `20261223145319_add_account_consent_audit.sql`
- `20261223145713_create_data_principal_requests.sql`
- `20261223145848_add_admin_privacy_request_workflow.sql`
- `20261223150005_harden_privacy_request_column_grants.sql`
- `20261223151253_restrict_consent_events_to_trusted_flows.sql`
- `20261223152521_create_account_sessions.sql`
- `20261223162745_add_admin_data_erasure_preflight.sql`

The new tables are `account_consent_events` and `data_principal_requests`. Both have RLS enabled. Member-side access is limited to the current user's rows. The privacy-request table grants members only the columns needed to submit and view their own requests; internal review columns are excluded from member grants.

The signup trigger records the current Terms and Privacy notice versions supplied during email/password registration. The OAuth callback records the versions on Google authentication. These records document the acknowledgement submitted in the application; they are not a substitute for legal review or a cryptographic proof of a person's identity.

## Manual provider and deployment configuration

These settings could not be verified from the connected Vercel account and must be checked by the project owner before production release.

### Vercel environment

Confirm the following variable names in the Vercel project settings; do not paste their values into source control or chat:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `INDEXINGO_ADMIN_EMAILS`
- `CRON_SECRET` for the scheduled backlink recheck endpoint
- `SUPABASE_SECRET_KEY` only as a server-side secret for the cron job; never expose it through a `NEXT_PUBLIC_` variable

The Google Cloud OAuth variables used by the separate Search Console integration are not the same thing as Supabase's Google Auth provider credentials.

### Supabase Auth URL and email settings

In Supabase Authentication settings:

1. Set the production Site URL to the canonical Indexingo site.
2. Add the production application callback `https://indexingo.vercel.app/auth/callback` to the allowed redirect URLs.
3. Add the exact Vercel preview callback URL after a preview hostname is created. Do not add an unnecessarily broad wildcard.
4. Keep **Confirm email** enabled. Email/password registration must not auto-confirm users or return a session before the signup email is verified.
5. For six-digit signup OTP, set the **Confirm signup** email subject to `Your Indexingo verification code` and paste the complete HTML from [`docs/email-templates/indexingo-signup-otp.html`](email-templates/indexingo-signup-otp.html) into the Supabase **Confirm signup** template. Keep the Supabase variable `{{ .Token }}` unchanged; Supabase supplies the one-time six-digit code. The template includes the Indexingo logo served from `/Indexingo.png`, a selectable/copyable code block, the Supabase confirmation link, account-safety instructions, links to the Privacy Notice and Terms, DPDP transparency information, the privacy/grievance contact and a disclosure of the basic Google sign-in scopes used by the app.

The HTML email itself deliberately does not use a JavaScript clipboard button: email clients commonly block script-based interactions. Users select/long-press the code in the email and copy it. The Indexingo verification screen provides **Paste code** and **Copy code** controls for supported browsers, with manual paste as a fallback.

The app verifies this code with Supabase Auth `verifyOtp({ email, token, type: "email" })`. Do not replace this with a frontend-generated code or store OTPs in the application database.
6. Configure custom SMTP or a Send Email hook before using this template for public users. This Supabase project was created on 11 December 2026 and is on the Free plan: projects created on or after 3 June 2026 cannot edit email templates while using the built-in email service. The built-in sender is also limited to pre-authorised team addresses and currently two emails per hour; it is not suitable for public signups.
7. Confirm password rules at the Auth provider level, not only in the frontend. Configure at least the same 12-character minimum and complexity requirements.
8. Verify Auth rate limits and consider enabling CAPTCHA protection for public signup and recovery endpoints.

### Google OAuth provider

Configure Google as a provider in Supabase Authentication. The Google Cloud OAuth client should use Supabase's provider callback:

`https://gihuazxxogovhziixrvc.supabase.co/auth/v1/callback`

The application callback returned to the website is:

`https://indexingo.vercel.app/auth/callback`

The app requests only `openid email profile`. Verify the provider is enabled, the consent screen uses the verified Indexingo identity, and the allowed application redirect URLs match the production and preview hosts exactly.

### Administrator bootstrap

The project currently has **zero active rows in `public.admin_memberships`**. Consequently, an allowlisted email alone is not enough to enter the admin area.

After the intended owner has created and verified their own Supabase Auth account:

1. Verify the account in Supabase Authentication → Users.
2. Copy that trusted account's Auth user UUID.
3. As a trusted database owner, insert the first owner membership in the SQL Editor, substituting the same verified UUID in both placeholders:

```sql
insert into public.admin_memberships (user_id, role, is_active, created_by)
values ('<VERIFIED_AUTH_USER_UUID>', 'owner', true, '<VERIFIED_AUTH_USER_UUID>')
on conflict (user_id) do update
set role = 'owner', is_active = true;
```

4. Add only that owner's verified email to `INDEXINGO_ADMIN_EMAILS` in Vercel and redeploy.

Never grant owner/admin membership through public registration or user-editable metadata.

### Leaked-password protection

Supabase currently reports leaked-password protection as disabled. Enable it in Supabase Auth settings where the project's plan supports it. Supabase documents this feature as available on Pro plans and above. If the project plan does not include it, record the limitation rather than claiming the protection is active.

## Privacy request handling

Members can submit access/export, correction, erasure, consent-withdrawal and grievance requests from `/account/privacy`. Members can view their own request status. Owners/admins can review requests from `/admin/privacy-requests`; every status change is recorded in the platform audit log.

An erasure request is a request for review, not an immediate account-deletion operation. The project still needs a documented retention review and a verified operational process for fulfilling or declining erasure requests where applicable.

## External configuration blockers verified

- Vercel production has its Supabase URL and publishable/legacy anon keys configured. The authentication-hardening Preview branch has its own branch-scoped Supabase URL, publishable key and legacy anon key. The scheduled recheck endpoint has separately generated sensitive `CRON_SECRET` values for production and the Preview branch.
- No `INDEXINGO_ADMIN_EMAILS` variable was present in the Vercel project's listed environment variables. Add only the actual verified owner email after the corresponding Supabase Auth account is confirmed and the first owner membership has been safely bootstrapped.
- Supabase Auth Google provider credentials and custom SMTP settings are not exposed by the connected Supabase tools. They still require the Google OAuth Client ID/Secret and a verified SMTP sender/domain and credentials from the chosen mail provider. Do not put provider secrets in GitHub or client-side Vercel variables.
- Email OTP signup UI and `verifyOtp` handling are implemented on the feature branch. The verification screen includes clipboard paste/copy actions. A responsive branded HTML confirmation template is stored at `docs/email-templates/indexingo-signup-otp.html`; its header uses the shared `/Indexingo.png` brand asset. Actual signup-code delivery is not yet end-to-end verified: the project was created on 11 December 2026 on the Free plan, so the custom confirmation template using `{{ .Token }}` requires custom SMTP or a Send Email hook. Configure and verify a sender domain before public registration.
- Supabase's built-in SMTP service on Free projects is limited to pre-authorised team addresses and a current limit of two emails per hour; it is not suitable for public production signup/recovery delivery. Custom SMTP is supported on Free plans according to current Supabase documentation.
- Google's app identity-only login request currently asks for `openid email profile`. Any separate Google API integration that requests sensitive or restricted scopes requires a separate scope review and may require Google's OAuth verification.

## India DPDP readiness note (as at 23 December 2026)

The DPDP Rules, 2025 were notified on 13 November 2025 with phased commencement. Rules 1, 2 and 17–21 commenced on publication; Rule 4 commences one year after publication; Rules 3, 5–16, 22 and 23 commence eighteen months after publication. The DPDP Act commencement notification similarly phases the Act: selected institutional/definition provisions commenced on publication, selected provisions one year later, and the principal processing/rights/obligation provisions eighteen months after publication (13 May 2027). Build readiness now, but have qualified Indian privacy counsel map Indexingo's actual role, processing purposes, retention, notices, consent, grievance and deletion procedures to the exact provisions and dates. This document and the implemented controls are not a legal opinion or compliance certification.

## Verification completed

- Supabase project status: `ACTIVE_HEALTHY`.
- New table columns, RLS policies and column-level grants were inspected after migration.
- A transaction under the simulated `authenticated` role successfully inserted a request for its own user and was rolled back; no test row was retained.
- Cross-user insert was denied by RLS.
- A member attempting to set a review status was denied by column privileges.
- A non-admin calling the admin list RPC was denied by the function's owner/admin check.
- Supabase security checks were re-run after the migrations.

## Not yet tested or implemented

- No local `npm run build` or automated browser suite has been run. A Vercel Preview build did pass TypeScript checks, generated all 60 static pages, created serverless functions and reached READY; the latest commit still requires its own preview build.
- The Vercel production deployment has not been changed. Preview route checks and live auth end-to-end tests remain separate from the successful build check.
- Email OTP logic and the copy/paste controls are implemented. The public Privacy Notice now describes the actual Google sign-in scopes (`openid email profile`) and separates basic sign-in from optional Google integrations. The live signup OTP flow still requires the Confirm signup template to contain `{{ .Token }}`, Confirm email to remain enabled, and custom SMTP or a Send Email hook. Email delivery and OTP redemption have not yet been end-to-end tested.
- Google OAuth, password reset, and session-expiry flows still require live end-to-end testing after provider configuration.
- TOTP MFA and app-observed session history have been implemented, but live authenticator enrollment and challenge flows still require end-to-end testing with a real account.
- Personal data export is implemented as a user-authenticated JSON download. It is capped at 5,000 rows per table and returns warnings for unavailable tables.
- Account erasure has an owner/admin-only impact preflight. It deliberately does not execute deletion while retention/anonymisation rules remain unapproved.
- Account erasure remains a request-and-review workflow, not an automatic hard-delete. The current schema has restrictive foreign keys from billing invoices, published pages and audit/reviewer records to `auth.users`; blindly deleting an account would either fail or risk losing business/audit records. A counsel-approved retention/anonymisation policy and tested deletion procedure are required before enabling destructive automation.
- Supabase currently reports warnings for the existing public username-availability SECURITY DEFINER function, authenticated-callable SECURITY DEFINER admin/utility functions, and disabled leaked-password protection. The admin functions added here perform explicit owner/admin checks, but the warnings remain visible and should be reviewed.
- Supabase organisation is on the Free plan. Supabase documents built-in leaked-password protection as Pro-and-above; do not claim it is enabled on this project or silently upgrade the plan.
- DPDP compliance is not certified by this code. The privacy notice, retention schedule, legal basis, grievance handling, age-related safeguards and processor arrangements require review against the applicable law and commencement dates by qualified counsel.

Do not merge or deploy to production until the provider settings, first-owner bootstrap, build, preview and end-to-end authentication tests have been completed.
