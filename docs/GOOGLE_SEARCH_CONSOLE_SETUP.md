# Indexingo — Google Search Console setup

## Required Vercel environment variables

Add these Production (and Preview if needed) variables:

- `NEXT_PUBLIC_APP_URL=https://indexingo.vercel.app`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `INDEXINGO_SESSION_SECRET` — a cryptographically random secret with at least 32 characters

Do not commit real credentials to Git or paste secrets into chat.

## Google Cloud OAuth configuration

1. Select or create a Google Cloud project.
2. Enable the Google Search Console API.
3. Configure the OAuth consent screen and add the intended Google account as a test user while the app is in testing.
4. Create an OAuth client ID of type **Web application**.
5. Add this exact Authorized redirect URI:

   `https://indexingo.vercel.app/api/google/callback`

6. Add the client ID, client secret, and a random session secret to Vercel environment variables.
7. Redeploy the Vercel project, then open `/workspace` and connect the Google account that manages the Search Console property.

## What the integration does

- Uses the read-only `webmasters.readonly` OAuth scope.
- Lists properties available to the connected Google account.
- Calls the Search Console URL Inspection API for a URL and selected property.
- Keeps the Google refresh token encrypted in an HttpOnly, Secure-in-production, SameSite=Lax cookie. The token is never returned to browser JavaScript.

## Important limitations

- The URL Inspection API reads Google's latest indexed information. It does not submit a URL for indexing.
- The API only works for properties available to the authenticated account.
- Google currently documents per-property inspection quotas (including 2,000 queries per day). A 5,000-URL technical audit is not the same as 5,000 Google inspections.
- Google does not guarantee that a crawled or submitted URL will be indexed.
- Third-party backlink URLs cannot be inspected in your Search Console unless you have access to the corresponding verified property.
- The restricted Google Indexing API is not used for ordinary backlinks.

## Bulk audit

The bulk workspace accepts up to 5,000 unique HTTP/HTTPS URLs per run and sends four concurrent technical audit requests from the browser. Results remain in the current browser session and can be exported as CSV. This first release does not persist jobs on a server or continue processing after the page is closed.
