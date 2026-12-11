"use client";

import { useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import "./indexnow.css";

const DAILY_LIMIT = 100;

export default function IndexNowPage() {
  const [raw, setRaw] = useState("");
  const [key, setKey] = useState("");
  const [sessionToken, setSessionToken] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submittedToday, setSubmittedToday] = useState(0);
  const [usageLoaded, setUsageLoaded] = useState(false);
  const [acceptedCount, setAcceptedCount] = useState(0);

  const urls = useMemo(() => {
    const unique = new Set<string>();
    raw.split(/[\n,\r]+/).forEach((line) => {
      const value = line.trim().replace(/^["']|["']$/g, "");
      if (/^https:\/\//i.test(value)) unique.add(value);
    });
    return Array.from(unique);
  }, [raw]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSessionToken(data.session?.access_token || "");
      setEmail(data.session?.user?.email || "");
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionToken(session?.access_token || "");
      setEmail(session?.user?.email || "");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessionToken) {
      setSubmittedToday(0);
      setUsageLoaded(false);
      return;
    }
    let active = true;
    void fetch("/api/indexnow/usage", {
      headers: { Authorization: "Bearer " + sessionToken },
      cache: "no-store"
    }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load daily usage.");
      if (active) {
        setSubmittedToday(Number(data.used) || 0);
        setUsageLoaded(true);
      }
    }).catch(() => {
      if (active) setUsageLoaded(false);
    });
    return () => { active = false; };
  }, [sessionToken]);

  async function submit() {
    if (!sessionToken) { setError("Please sign in to use the daily submission allowance."); return; }
    if (!urls.length || busy) return;
    if (urls.length > DAILY_LIMIT) { setError("The daily submission limit is 100 URLs. Keep this batch to 100 or fewer."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/indexnow/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + sessionToken },
        body: JSON.stringify({ urls, key })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Submission failed.");
      const usageResponse = await fetch("/api/indexnow/usage", { headers: { Authorization: "Bearer " + sessionToken }, cache: "no-store" });
      const usageData = await usageResponse.json();
      if (usageResponse.ok) { setSubmittedToday(Number(usageData.used) || 0); setUsageLoaded(true); }
      setAcceptedCount(data.submitted);
      setMessage(data.message || "IndexNow accepted the notification.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Submission failed.");
    } finally { setBusy(false); }
  }

  const host = urls[0] ? (() => { try { return new URL(urls[0]).hostname; } catch { return "—"; } })() : "—";
  const remaining = Math.max(0, DAILY_LIMIT - submittedToday);

  return (
    <main className="indexnow-page">
      <div className="indexnow-wrap">
        
        <section className="indexnow-hero">
          <span className="indexnow-eyebrow">INDEXINGO · SEARCH ENGINE NOTIFICATIONS</span>
          <h1>Submit URLs.<br/><span>Help search engines discover updates.</span></h1>
          <p>Notify IndexNow participating search engines, including Bing and Yandex, about eligible URL changes. Google uses a separate Search Console workflow and does not participate in IndexNow.</p>
          <div className="indexnow-stats">
            <div><strong>100</strong><span>Daily URL allowance</span></div>
            <div><strong>5,000</strong><span>Existing bulk audit capacity</span></div>
            <div><strong>{usageLoaded ? remaining : "—"}</strong><span>Remaining today on your account</span></div>
          </div>
        </section>

        <section className="indexnow-card">
          <div className="indexnow-card-heading">
            <div><span className="indexnow-kicker">01 / VERIFIED HOST SUBMISSION</span><h2>Submit up to 100 URLs</h2><p>All URLs in one batch must belong to the same verified HTTPS host.</p></div>
            <span className="indexnow-limit">{urls.length} / 100</span>
          </div>

          {!sessionToken ? (
            <div className="indexnow-signin">
              <strong>Sign in required</strong>
              <p>Your daily allowance is securely counted against your Indexingo account.</p>
              <a href="/account?next=%2Findexnow">Sign in to continue ↗</a>
            </div>
          ) : <div className="indexnow-account">Signed in as <strong>{email || "your account"}</strong></div>}

          <label className="indexnow-field">INDEXNOW KEY
            <input type="password" value={key} onChange={(event) => setKey(event.target.value)} placeholder="Enter your 8–128 character hexadecimal key" autoComplete="off"/>
            <small>Generate a key and publish it as a plain-text file named <code>YOUR_KEY.txt</code> in the root of the website.</small>
          </label>

          <label className="indexnow-field">URLS TO NOTIFY
            <textarea value={raw} onChange={(event) => { setRaw(event.target.value); setError(""); setMessage(""); }} placeholder={"https://yourdomain.com/new-page\nhttps://yourdomain.com/updated-page"} rows={8}/>
            <small>One URL per line. Duplicate URLs are removed automatically. Current host: <strong>{host}</strong></small>
          </label>

          <div className="indexnow-actions">
            <button type="button" className="indexnow-secondary" onClick={() => { setRaw(""); setMessage(""); setError(""); }} disabled={!raw || busy}>Clear URLs</button>
            <button type="button" className="indexnow-primary" onClick={submit} disabled={!sessionToken || busy || !urls.length || urls.length > DAILY_LIMIT || !key.trim()}>
              {busy ? "Submitting…" : `Notify IndexNow · ${urls.length} URLs →`}
            </button>
          </div>

          {error && <div className="indexnow-alert error" role="alert">{error}</div>}
          {message && <div className="indexnow-alert success" role="status"><strong>Notification accepted</strong><br/>{message}<br/><small>Accepted URLs: {acceptedCount}. This is not an indexing confirmation.</small></div>}
          <div className="indexnow-progress"><span>Daily limit remaining on your account</span><strong>{usageLoaded ? `${remaining} / 100` : "Loading…"}</strong></div>
          <div className="indexnow-progress-track"><i style={{ width: `${(usageLoaded ? remaining : 0) / DAILY_LIMIT * 100}%` }}/></div>
        </section>

        <section className="indexnow-card indexnow-engine-status">
          <span className="indexnow-kicker">02 / MULTI-ENGINE STATUS MONITOR</span>
          <h2>Search engine notification & verification</h2>
          <p>One verified IndexNow submission is shared with participating engines. The response confirms notification receipt, not crawling or indexing by each engine.</p>
          <div className="indexnow-engine-grid">
            <article><span className="engine-mark bing">B</span><div><strong>Bing</strong><small>{acceptedCount > 0 ? "IndexNow notification accepted · indexing unverified" : "Waiting for an accepted IndexNow notification"}</small></div></article>
            <article><span className="engine-mark yandex">Y</span><div><strong>Yandex</strong><small>{acceptedCount > 0 ? "IndexNow notification accepted · indexing unverified" : "Waiting for an accepted IndexNow notification"}</small></div></article>
            <article><span className="engine-mark google">G</span><div><strong>Google</strong><small>Separate Search Console inspection · no general backlink submission API</small></div></article>
          </div>
          <div className="indexnow-status-note">
            <strong>{acceptedCount > 0 ? "Latest batch: notification accepted" : "No accepted batch in this page session"}</strong>
            <span>{acceptedCount > 0 ? acceptedCount + " URL(s) sent through the shared IndexNow endpoint. Bing/Yandex crawl and index outcomes are not confirmed by this response." : "Submit an eligible URL batch above to notify participating IndexNow engines."}</span>
          </div>
          <a className="indexnow-text-link" href="/workspace">Open Google Search Console inspection ↗</a>
        </section>

        <section className="indexnow-card indexnow-explainer">
          <span className="indexnow-kicker">02 / IMPORTANT OWNERSHIP RULES</span>
          <h2>Can Indexingo submit third-party backlinks?</h2>
          <p><strong>Only when the publisher cooperates.</strong> IndexNow requires a key file on the exact host being submitted. For a backlink on someone else's website, you cannot place that file yourself unless the site owner gives you access and publishes it.</p>
          <div className="indexnow-engine-grid">
            <article><span className="engine-mark bing">B</span><div><strong>Bing</strong><small>IndexNow participant</small></div></article>
            <article><span className="engine-mark yandex">Y</span><div><strong>Yandex</strong><small>IndexNow participant</small></div></article>
            <article><span className="engine-mark google">G</span><div><strong>Google</strong><small>Not an IndexNow participant</small></div></article>
          </div>
          <p className="indexnow-warning">A successful response means the notification was received. It does not guarantee that a search engine will crawl or index the URL. Google does not accept ordinary backlink URLs through its Indexing API; that API is limited to JobPosting and livestream BroadcastEvent pages. Use Search Console inspection only for properties you own or are authorized to access.</p>
          <a className="indexnow-text-link" href="/workspace">Open 5,000 URL backlink audit & Google inspection ↗</a>
        </section>
        
      </div>
    </main>
  );
}
