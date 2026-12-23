# Indexingo administrator access setup

There is no shared or hard-coded administrator username/password.

## Configure the administrator allowlist

In the Vercel project, open Settings → Environment Variables and add:

- `INDEXINGO_ADMIN_EMAILS`: one or more existing Supabase Auth email addresses, comma-separated (for example, `admin@example.com`).
- `SUPABASE_SECRET_KEY`: the Supabase server-side secret used by the scheduled backlink recheck job. Never use a `NEXT_PUBLIC_` prefix and never expose this value in client code.
- `CRON_SECRET`: the bearer secret required by the scheduled backlink recheck endpoint.

The public Supabase URL and publishable key must also be configured as required by the existing account integration.

After adding/changing variables, redeploy the Preview environment. Create the administrator identity through the normal Supabase sign-up flow using an email address listed in `INDEXINGO_ADMIN_EMAILS`, then sign in at `/admin/login`. Use a strong, unique password and keep it private.

## Admin routes

- `/admin/login`: administrator sign-in entry
- `/admin`: checks the signed-in user's email against the server-side allowlist
- `/admin/backlinks`: pending backlink review queue

Only allowlisted emails with an active `owner` or `admin` membership can pass the admin access endpoint. Both the email allowlist and the Supabase role membership are checked server-side. The backlink moderation API uses the signed-in user JWT and publishable key with database policies; the scheduled backlink recheck job is the server-side workflow that uses `SUPABASE_SECRET_KEY`.

## Bootstrap the first owner

Public registration never grants administrator privileges. After the intended owner has created and verified their own Supabase Auth account, confirm the email and UUID in Authentication → Users. A trusted database owner must then create the first active owner membership in the SQL Editor (replace the placeholder with that verified account UUID):

```sql
insert into public.admin_memberships (user_id, role, is_active, created_by)
values ('<VERIFIED_AUTH_USER_UUID>', 'owner', true, '<VERIFIED_AUTH_USER_UUID>')
on conflict (user_id) do update
set role = 'owner', is_active = true;
```

Add the same account's verified email to `INDEXINGO_ADMIN_EMAILS` in Vercel. An email allowlist entry without an active owner/admin membership is not sufficient. Do not grant this role from the public signup form or from user-editable metadata.

## Privacy request administration

The owner/admin-only `/admin/privacy-requests` route reviews data access, correction, erasure, consent-withdrawal and grievance requests. Review status changes are permission-checked by Supabase and written to `platform_audit_logs`.

## Important

Do not add passwords, service-role keys, or other secrets to source control, chat, screenshots, or public documentation. The allowlist grants administrator privileges to the listed accounts; add only accounts controlled by the site owner.
