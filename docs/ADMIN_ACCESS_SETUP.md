# Indexingo administrator access setup

There is no shared or hard-coded administrator username/password.

## Configure the administrator allowlist

In the Vercel project, open Settings → Environment Variables and add:

- `INDEXINGO_ADMIN_EMAILS`: one or more existing Supabase Auth email addresses, comma-separated (for example, `admin@example.com`).
- `SUPABASE_SERVICE_ROLE_KEY`: the Supabase service-role secret, used only by the server-side backlink moderation route. Never use a `NEXT_PUBLIC_` prefix and never expose this value in client code.

The public Supabase URL and publishable key must also be configured as required by the existing account integration.

After adding/changing variables, redeploy the Preview environment. Create the administrator identity through the normal Supabase sign-up flow using an email address listed in `INDEXINGO_ADMIN_EMAILS`, then sign in at `/admin/login`. Use a strong, unique password and keep it private.

## Admin routes

- `/admin/login`: administrator sign-in entry
- `/admin`: checks the signed-in user's email against the server-side allowlist
- `/admin/backlinks`: pending backlink review queue

Only allowlisted emails with an active `owner` or `admin` membership can pass the admin access endpoint. Both the email allowlist and the Supabase role membership are checked server-side. Backlink approval also requires the server-side service-role key. Do not share service-role credentials or put them in browser code.

## Important

Do not add passwords, service-role keys, or other secrets to source control, chat, screenshots, or public documentation. The allowlist grants administrator privileges to the listed accounts; add only accounts controlled by the site owner.
