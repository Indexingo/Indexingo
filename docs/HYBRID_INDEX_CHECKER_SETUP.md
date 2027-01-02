# Hybrid Google Index Checker setup

The hybrid checker is available inside `/workspace`.

## Verification modes

### Search Console — owned properties

Uses the existing read-only Google Search Console OAuth connection and URL Inspection API. The selected property must be accessible to the connected Google account, and every URL in the batch must belong to that property.

Google's inspection quota applies per property. The UI submits up to 6 URLs per request (three concurrent upstream checks) and does not imply that an inspection request submits a URL for indexing.

### Google Search — third-party URLs

The checker uses a server-side SERP provider adapter to query Google organic results. It requires a SerpApi key stored only on the server:

- `SERPAPI_API_KEY`

Add this variable to the Vercel project environment (Production and Preview as needed), then redeploy. Never expose this key through a `NEXT_PUBLIC_` variable or commit it to Git.

If the provider is not configured, results are marked `Not Confirmed`; the application does not fabricate index statuses or scrape Google result pages directly. A URL found in returned organic results is marked `Indexed`. A URL not found is marked `Not Confirmed`, because search result absence is not proof that a URL is absent from Google's index.

SERP provider usage may incur charges and is subject to the provider's plan, quotas, and terms. Confirm pricing and usage limits with the provider before enabling bulk checks.

## Import, results, and history

- Paste up to 5,000 unique HTTP/HTTPS URLs.
- Import CSV, TXT, or XML sitemap files. Sitemap index files are detected and the UI asks you to import each child sitemap XML separately.
- Process requests in batches of up to 100 URLs, with three concurrent upstream checks.
- Filter by Indexed, Not Indexed, Not Confirmed, and Errors.
- Export filtered or complete results to CSV.
- Recent run summaries are stored in browser local storage on the current device. They are not server-side job records and are not synchronized across devices.

## Important status definitions

- **Indexed:** Google Search Console reports a positive indexed verdict, or an exact URL is present in the returned Google organic results.
- **Not Indexed:** Only used when Search Console returns a clear negative verdict and an exclusion/not-indexed coverage state.
- **Not Confirmed:** Search results do not contain an exact match, the API response is inconclusive, or the SERP provider is not configured.
- **Error:** The upstream request failed and did not produce a usable inspection result.

The Google Search method is an observed search-results check, not a complete view of Google's index. Search Console is the preferred source for properties the user manages.
