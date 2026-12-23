# Indexingo authentication and privacy environment

This document describes the authentication and account-privacy changes in the `feature/authentication-hardening` branch and the Supabase migrations applied to project `gihuazxxogovhziixrvc`.

## Existing architecture retained

- Next.js App Router, React and TypeScript.
- Supabase Auth for email/password and Google OAuth.
- `@supabase/ssr` browser/server clients and the existing PKCE callback.
- Existing `profiles`, `admin_memberships`, database relationships and Row Level Security.
- Existing administrator allowlist and owner/admin role checks.

The existing authentication flow was extended rather than replaced.

## Account routes

| Route | Behaviour |
| --- | --- |
| `/account` | Sign-in, create account, profile and account entry point |
| `/login` | Redirects to the sign-in view on `/account` |
| `/signup` | Redirects to the registration view on `/account` |
| `/forgot-password` | Opens the password recovery form |
| `/reset-password` | Opens the recovery-session password update form |
| `/verify-email` | Opens the verification resend state |
| `/account/security` | Password change and global sign-out |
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
- OAuth callback validates the redirect as a relative local path, exchanges the PKCE code server-side and applies no-store/noindex headers.
- Supabase Auth creates and manages password hashes and sessions; no custom password hashing is introduced.
- Existing global sign-out action remains available in account security.
- Middleware protects account profile, security and privacy routes.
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
4. Verify email confirmation and password-recovery email templates, SMTP delivery, sender identity and expiry settings.
5. Confirm password rules at the Auth provider level, not only in the frontend. Configure at least the same 12-character minimum and complexity requirements.
6. Verify Auth rate limits and consider enabling CAPTCHA protection for public signup and recovery endpoints.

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
- Actual signup, verification-email delivery, Google OAuth, password reset, and session-expiry flows still require live end-to-end testing after provider configuration.
- MFA, active-session listing and login-activity history are not implemented in this branch.
- The privacy request queue provides a submission and review workflow; automatic data export and automated account deletion are not implemented.
- Supabase currently reports warnings for the existing public username-availability SECURITY DEFINER function, authenticated-callable SECURITY DEFINER admin/utility functions, and disabled leaked-password protection. The admin functions added here perform explicit owner/admin checks, but the warnings remain visible and should be reviewed.
- DPDP compliance is not certified by this code. The privacy notice, retention schedule, legal basis, grievance handling, age-related safeguards and processor arrangements require review against the applicable law and commencement dates by qualified counsel.

Do not merge or deploy to production until the provider settings, first-owner bootstrap, build, preview and end-to-end authentication tests have been completed.
