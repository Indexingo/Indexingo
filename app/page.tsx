"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import BacklinkCategoryHub from "@/components/backlink-category-hub";
import "./backlink-categories.css";
type Audit = {
  requestedUrl: string;
  finalUrl?: string;
  httpStatus?: number;
  title?: string;
  metaDescription?: string;
  h1?: string;
  canonical?: string;
  robotsMeta?: string;
  xRobots?: string;
  robotsTxt?: string;
  noindex?: boolean;
  indexStatus?: string;
  googleVerdict?: string;
  coverageState?: string;
  googleCanonical?: string;
  lastCrawlTime?: string;
  issue?: string;
  error?: string;
  backlink?: { checked: boolean; found: boolean; href: string; anchorText: string; rel: string; linkType: string; status?: string; targetUrl?: string; renderingMode?: string; renderingNote?: string };
};

export default function Home() {
  const [raw, setRaw] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [rows, setRows] = useState<Audit[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("Your workspace is ready. Add URLs to begin.");
  const [gscConnected, setGscConnected] = useState(false);
  const [gscSites, setGscSites] = useState<{siteUrl:string;permissionLevel:string}[]>([]);
  const [gscSiteUrl, setGscSiteUrl] = useState("");
  const [gscLoading, setGscLoading] = useState(false);
  const [gscError, setGscError] = useState("");
  const [inspectingUrl, setInspectingUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const urls = useMemo(
    () => Array.from(new Set(raw.split(/[\n,\r]+/).map((url) => url.trim()).filter(Boolean))),
    [raw]
  );

  async function loadGoogleSites() {
    setGscLoading(true); setGscError("");
    try {
      const response = await fetch("/api/google/sites", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load Search Console properties.");
      const available = (data.sites || []) as {siteUrl:string;permissionLevel:string}[];
      setGscSites(available);
      setGscSiteUrl((current) => current || available[0]?.siteUrl || "");
    } catch (error) { setGscError(error instanceof Error ? error.message : "Could not load Search Console properties."); }
    finally { setGscLoading(false); }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("gsc") === "connected") setMessage("Google Search Console connected. Choose a property to verify indexing.");
    void fetch("/api/google/status", { cache: "no-store" }).then((response) => response.json()).then((data) => {
      const active = Boolean(data.connected); setGscConnected(active); if (active) void loadGoogleSites();
    }).catch(() => setGscConnected(false));
  }, []);

  function propertyMatches(urlValue: string, property: string) {
    try {
      const url = new URL(urlValue);
      if (property.startsWith("sc-domain:")) {
        const domain = property.slice(10).toLowerCase().replace(/^\\*\\./, "");
        return url.hostname.toLowerCase() === domain || url.hostname.toLowerCase().endsWith("." + domain);
      }
      const prefix = new URL(property);
      const path = prefix.pathname.endsWith("/") ? prefix.pathname : prefix.pathname + "/";
      return url.origin === prefix.origin && (url.pathname === prefix.pathname || url.pathname.startsWith(path));
    } catch { return false; }
  }

  async function inspectWithGoogle(url: string) {
    const matching = (gscSiteUrl && propertyMatches(url, gscSiteUrl) ? gscSites.find((site) => site.siteUrl === gscSiteUrl) : undefined) || gscSites.filter((site) => propertyMatches(url, site.siteUrl)).sort((a,b) => b.siteUrl.length-a.siteUrl.length)[0];
    if (!matching) return { indexStatus: "Not checked — no matching property" };
    const response = await fetch("/api/google/inspect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, siteUrl: matching.siteUrl }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Google URL inspection failed.");
    const result = data.result?.indexStatusResult || {};
    const verdict = String(result.verdict || "").toUpperCase();
    const coverage = String(result.coverageState || "");
    const indexStatus = verdict === "PASS" ? "Indexed" : verdict === "NEUTRAL" ? "Excluded by Google" : verdict === "FAIL" ? "Indexing error in Google" : "Google verdict unavailable";
    return { indexStatus, googleVerdict: verdict, coverageState: coverage, googleCanonical: result.googleCanonical || "", lastCrawlTime: result.lastCrawlTime || "" };
  }

  async function verifyRow(url: string) {
    setInspectingUrl(url); setGscError("");
    try { const result = await inspectWithGoogle(url); setRows((current) => current.map((row) => row.requestedUrl === url ? { ...row, ...result } : row)); }
    catch (error) { setGscError(error instanceof Error ? error.message : "Google URL inspection failed."); }
    finally { setInspectingUrl(""); }
  }

  async function runAudit(list = urls) {
    if (!list.length || busy) return;
    if (!targetUrl.trim()) { setMessage("Enter your destination website/page URL first. Backlink detection cannot run without a target."); return; }
    try { new URL(targetUrl.trim()); } catch { setMessage("Enter a valid destination URL, including https://."); return; }
    setBusy(true);
    setRows([]);
    setProgress(0);
    setMessage("Starting technical checks…");
    const output: Audit[] = [];

    for (let i = 0; i < list.length; i++) {
      try {
        const response = await fetch("/api/audit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: list[i], targetUrl: targetUrl.trim() }),
        });
        const data = await response.json();
        let row: Audit = response.ok
          ? data
          : { requestedUrl: list[i], error: data.error || "Audit failed", indexStatus: "Technical check failed" };
        if (response.ok && gscConnected) {
          try { row = { ...row, ...await inspectWithGoogle(list[i]) }; }
          catch { row.indexStatus = "Google inspection unavailable"; }
        } else if (response.ok) {
          row.indexStatus = "Not checked — connect Search Console";
        }
        output.push(row);
      } catch (error) {
        output.push({
          requestedUrl: list[i],
          error: error instanceof Error ? error.message : "Request failed",
          indexStatus: "Technical check failed",
        });
      }
      setRows([...output]);
      setProgress(Math.round(((i + 1) / list.length) * 100));
      setMessage(`Checking URL ${i + 1} of ${list.length}…`);
    }

    setBusy(false);
    setMessage(
      `Technical audit complete for ${list.length} URL(s). Important: Indexingo checks technical signals only; it does not submit URLs to Google or guarantee indexing.`
    );
  }

  function importFile(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const found = text
        .split(/[\n,\r]+/)
        .map((url) => url.trim())
        .filter((url) => /^https?:\/\//i.test(url));
      setRaw(found.join("\n"));
      setMessage(`Imported ${found.length} URL(s). Review the list, then run your audit.`);
    };
    reader.readAsText(file);
  }

  function exportCsv() {
    const columns = [
      "requestedUrl", "finalUrl", "httpStatus", "title", "metaDescription", "h1",
      "canonical", "robotsMeta", "xRobots", "robotsTxt", "noindex", "indexStatus", "googleVerdict", "coverageState", "googleCanonical", "lastCrawlTime", "targetUrl", "backlinkStatus", "backlinkFound", "backlinkHref", "anchorText", "linkRel", "linkType", "renderingMode", "renderingNote", "issue", "error",
    ];
    const escapeCsv = (value: unknown) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
    const csv = [
      columns.join(","),
      ...rows.map((row) => columns.map((column) => {
        const nested: Record<string, unknown> = {
          targetUrl: row.backlink?.targetUrl, backlinkStatus: row.backlink?.status,
          backlinkFound: row.backlink?.found, backlinkHref: row.backlink?.href,
          anchorText: row.backlink?.anchorText, linkRel: row.backlink?.rel, linkType: row.backlink?.linkType, renderingMode: row.backlink?.renderingMode, renderingNote: row.backlink?.renderingNote
        };
        const value = column in nested ? nested[column] : (row as unknown as Record<string, unknown>)[column];
        return escapeCsv(value);
      }).join(",")),
    ].join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "indexingo-url-audit.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <div className="site">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="site-shell">
        


        <main id="top">
          <section className="hero">
            <div className="hero-copy">
              <div className="eyebrow"><span className="eyebrow-line" /> SEARCH VISIBILITY, MADE CLEAR</div>
              <h1>Make every URL<br /><span>search-ready.</span></h1>
              <p className="hero-lead">
                An all-in-one URL indexing and technical SEO workspace. Audit links in bulk, uncover crawl blockers, and inspect Google Search Console signals — with clear, actionable results.
              </p>
              <div className="hero-actions">
                <a className="button button-primary" href="#workspace">Check a URL <span>↗</span></a>
                <a className="text-link" href="/indexing-guide">Explore indexing guide <span>↗</span></a>
              </div>
              <div className="trust-row"><span>✦ Up to 5,000 URLs per bulk audit</span><span>✦ CSV import &amp; export</span><span>✦ Google Search Console inspection</span></div>
            </div>
            <div className="hero-visual" aria-hidden="true">
              <div className="orb orb-back" />
              <div className="orb orb-front" />
              <div className="orbit orbit-a" /><div className="orbit orbit-b" />
              <div className="floating-chip chip-top"><span className="chip-dot green" /> URL health <b>Ready</b></div>
              <div className="floating-chip chip-bottom"><span className="chip-icon">⌁</span> Crawl signals <b>01 / 04</b></div>
              <div className="hero-glass-card"><span className="mini-label">INDEXING READINESS</span><strong>URL<br />intelligence.</strong><div className="mini-bars"><i /><i /><i /><i /><i /></div></div>
            </div>
          </section>

          <BacklinkCategoryHub />

          <section className="metrics-grid" aria-label="Workspace highlights">
            <div className="metric-card glass"><span className="metric-icon">↗</span><div><strong>{urls.length.toLocaleString()}</strong><small>URLs in your list</small></div><span className="metric-caption">Ready to check</span></div>
            <div className="metric-card glass"><span className="metric-icon">⌕</span><div><strong>{rows.length.toLocaleString()}</strong><small>Audit results</small></div><span className="metric-caption">This session</span></div>
            <div className="metric-card glass"><span className="metric-icon">◷</span><div><strong>Days → weeks</strong><small>Google crawl window</small></div><span className="metric-caption">No fixed guarantee</span></div>
          </section>

          <section id="workspace" className="workspace-section">
            <div className="section-heading">
              <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR WORKSPACE</div><h2>Run a URL health check</h2><p>Paste public URLs or import a list. Indexingo will check technical signals and organise the findings.</p></div>
              <span className="secure-label">◈ &nbsp; Public URL checks</span>
            </div>

            <div className="workspace-grid">
              <div className="glass workspace-main">
                <div className="panel-title-row"><div><span className="step-label">01 / INPUT</span><h3>Add backlink URLs</h3></div><span className="count-pill">{urls.length} unique URL{urls.length === 1 ? "" : "s"}</span></div>
                <label className="step-label" htmlFor="backlink-target-url">YOUR WEBSITE / DESTINATION URL (REQUIRED)</label>
                <input id="backlink-target-url" className="url-input" type="url" required value={targetUrl} onChange={(event) => setTargetUrl(event.target.value)} placeholder="https://theglamsutra.com/" aria-label="Destination website URL for backlink detection" />
                <p className="muted-copy">Enter the page your publisher URLs should link to. www/non-www and trailing-slash differences are normalized.</p>
                <textarea
                  className="url-input"
                  value={raw}
                  onChange={(event) => setRaw(event.target.value)}
                  placeholder={"https://example.com/page-one\nhttps://example.com/page-two\nhttps://example.com/page-three"}
                  aria-label="Enter URLs, one per line"
                />
                <div className="input-footer"><span>One URL per line · Duplicate URLs are removed</span><button className="subtle-button" onClick={() => setRaw("")} disabled={!raw || busy}>Clear list</button></div>
                <div className="button-row">
                  <button className="button button-secondary" onClick={() => fileRef.current?.click()}>＋ Import CSV / TXT</button>
                  <input ref={fileRef} type="file" accept=".csv,.txt" hidden onChange={(event) => importFile(event.target.files?.[0])} />
                  <button className="button button-primary" disabled={busy || !urls.length || !targetUrl.trim()} onClick={() => runAudit()}>
                    {busy ? <><span className="spinner" /> Checking…</> : <>Check {urls.length || ""} URL{urls.length === 1 ? "" : "s"} <span>→</span></>}
                  </button>
                </div>
                <div className="progress-area"><div className="progress-copy"><span>{busy ? "AUDIT IN PROGRESS" : "WORKSPACE STATUS"}</span><b>{progress}%</b></div><div className="progress-track"><i style={{ width: progress + "%" }} /></div><p aria-live="polite">{message}</p></div>
                <div className="honesty-note"><span>ⓘ</span><p><strong>A quick note:</strong> checking a URL here does not send it to Google for indexing. Indexingo reports technical checks only; Google decides independently whether and when to index a page.</p></div>
              </div>

              <aside className="glass coverage-card">
                <span className="step-label">02 / WHAT WE CHECK</span><h3>Technical signals</h3><p className="muted-copy">A first-pass view of common issues that can affect crawling and indexing eligibility.</p>
                <ul className="check-list">
                  <li><span>✓</span> HTTP response & redirects</li>
                  <li><span>✓</span> Page title & meta description</li>
                  <li><span>✓</span> H1 heading presence</li>
                  <li><span>✓</span> Canonical URL signal</li>
                  <li><span>✓</span> Meta / X-Robots noindex</li>
                  <li><span>✓</span> Robots.txt availability</li>
                </ul>
                <div className="coverage-foot"><span className="status-dot" /> <span>{gscConnected ? "Search Console connected — Google index can be checked for matching properties" : "Google index status requires Search Console access"}</span></div>
              </aside>
            </div>
            <div className="glass gsc-inline-panel">
              <div>
                <span className="step-label">GOOGLE INDEX VERIFICATION</span>
                <h3>{gscConnected ? "Search Console is connected" : "Verify the real Google index status"}</h3>
                <p>{gscConnected ? "URLs belonging to properties you manage are checked against Google's indexed data during the audit." : "Connect the Google account that owns the Search Console property. Indexingo can then show Google's actual indexed verdict instead of guessing from HTTP and robots signals."}</p>
              </div>
              {gscConnected ? <div className="gsc-inline-controls">
                <label>Search Console property
                  <select value={gscSiteUrl} onChange={(event) => setGscSiteUrl(event.target.value)} disabled={gscLoading}>
                    <option value="">{gscLoading ? "Loading properties…" : "Select a property"}</option>
                    {gscSites.map((site) => <option key={site.siteUrl} value={site.siteUrl}>{site.siteUrl} — {site.permissionLevel}</option>)}
                  </select>
                </label>
                <button className="button button-secondary" onClick={loadGoogleSites} disabled={gscLoading}>↻ Refresh properties</button>
                <button className="subtle-button" onClick={async () => { await fetch("/api/google/disconnect", { method: "POST" }); setGscConnected(false); setGscSites([]); setGscSiteUrl(""); }}>Disconnect</button>
              </div> : <a className="button button-primary" href="/api/google/connect">Connect Google Search Console ↗</a>}
              {gscError && <p className="gsc-inline-error" role="alert">{gscError}</p>}
            </div>
          </section>

          <section className="glass results-card">
            <p className="muted-copy">Backlink detection checks publisher HTML responses. JavaScript-injected links may need a separate browser-rendered scan and are not counted as confirmed or missing here.</p>
            <div className="results-heading"><div><span className="step-label">03 / FINDINGS</span><h3>Your audit results</h3></div><div className="results-actions"><span className="count-pill">{rows.length} records</span><button className="button button-secondary button-small" disabled={!rows.length} onClick={exportCsv}>↓ Export CSV</button><button className="button button-secondary button-small" disabled={busy || !rows.length} onClick={() => runAudit(rows.map((row) => row.requestedUrl))}>↻ Recheck</button></div></div>
            {!rows.length ? <div className="empty-state"><div className="empty-icon">⌁</div><strong>Your results will appear here</strong><p>Add URLs above and run a check to see their technical signals.</p></div> :
              <div className="table-wrap"><table><thead><tr><th>URL</th><th>HTTP</th><th>Backlink check</th><th>Technical finding</th><th>Google index status</th><th>Verify</th></tr></thead><tbody>{rows.map((row, index) => <tr key={row.requestedUrl + index}><td><a href={row.requestedUrl} target="_blank" rel="noreferrer">{row.requestedUrl}</a></td><td>{row.httpStatus ?? "—"}</td><td>{row.backlink?.status === "found" ? `${row.backlink.linkType} · ${row.backlink.anchorText || "Link found"}` : row.backlink?.status === "missing" ? "Target link missing in fetched HTML" : row.backlink?.status === "blocked" ? "HTTP 403 · blocked" : row.backlink?.status === "not_found" ? "HTTP 404 · not found" : row.backlink?.status === "source_unavailable" ? "Publisher HTTP error" : row.backlink?.status === "unsupported_content" ? "Non-HTML / unsupported" : "Not checked"}</td><td>{row.error || row.issue || "No obvious issue found"}</td><td><span className="status-pill">{row.indexStatus || "Not checked"}</span>{row.coverageState && <small className="google-coverage">{row.coverageState}</small>}{row.lastCrawlTime && <small className="google-coverage">Last crawl: {new Date(row.lastCrawlTime).toLocaleDateString()}</small>}</td><td><button className="subtle-button" disabled={!gscConnected || inspectingUrl === row.requestedUrl} onClick={() => verifyRow(row.requestedUrl)}>{inspectingUrl === row.requestedUrl ? "Checking…" : "Inspect"}</button></td></tr>)}</tbody></table></div>}
          </section>

          <section id="how-it-works" className="info-section">
            <div className="section-heading compact"><div><div className="eyebrow"><span className="eyebrow-line" /> SIMPLE BY DESIGN</div><h2>From URL list to useful signals</h2></div></div>
            <div className="steps-grid">
              <article className="glass step-card"><span>01</span><h3>Add URLs</h3><p>Paste links or import a CSV/TXT list. Your duplicate URLs are automatically removed.</p></article>
              <article className="glass step-card"><span>02</span><h3>Check technical health</h3><p>Review HTTP status, redirects, metadata, canonical and robots directives.</p></article>
              <article className="glass step-card"><span>03</span><h3>Export & improve</h3><p>Download your findings, fix issues on sites you manage, and verify indexing in Search Console.</p></article>
            </div>
          </section>

          <section id="indexing-guide" className="indexing-section">
            <div className="glass indexing-main">
              <div className="eyebrow"><span className="eyebrow-line" /> THE INDEXING QUESTION</div>
              <h2>How long after submitting a link will it be indexed?</h2>
              <div className="time-highlight"><strong>A few days to a few weeks</strong><span>Google's published guidance for recrawling</span></div>
              <p>Google says crawling can take anywhere from a few days to a few weeks. This is a general range, not a promise: requesting a crawl does not guarantee that a page will appear in Search, instantly or at all.</p>
              <p className="muted-copy">Indexingo's current URL checker does not submit URLs to Google. For a page you own, you can request indexing through Search Console after verifying the property. For third-party backlink pages, only the site owner can make that request.</p>
              <a className="text-link" href="https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl" target="_blank" rel="noreferrer">Read Google's recrawl guidance ↗</a>
            </div>
            <div className="glass factors-card"><span className="step-label">WHAT AFFECTS INDEXING?</span><h3>Google makes the final decision</h3><ul className="factor-list"><li>Googlebot can access the page</li><li>The page returns a successful response</li><li>Content is useful and indexable</li><li>Robots rules don't block indexing</li><li>Google selects the page for its index</li></ul><div className="factor-callout">A technically healthy page is eligible for indexing — it is not guaranteed to be indexed.</div></div>
          </section>

          <section className="faq-section">
            <div className="eyebrow"><span className="eyebrow-line" /> CLEAR ANSWERS</div><h2>Frequently asked questions</h2>
            <div className="faq-grid">
              <article className="glass faq-card"><h3>Does Indexingo submit my URLs to Google?</h3><p>No. This version checks public technical signals only. It does not submit URLs to Google or claim that a URL is indexed.</p></article>
              <article className="glass faq-card"><h3>Can I check backlink URLs?</h3><p>Yes, if the URLs are publicly accessible. The audit can inspect technical responses, but it cannot access private site data or request indexing on another owner's behalf.</p></article>
              <article className="glass faq-card"><h3>Does a successful audit guarantee indexing?</h3><p>No. It only helps identify some technical signals. Google independently decides what it crawls, indexes and shows in search results.</p></article>
              <article className="glass faq-card"><h3>How can I confirm indexing?</h3><p>Use Search Console URL Inspection for a property you own or have permission to access. A public site: search is only a rough check, not a complete status report.</p></article>
            </div>
          </section>
        </main>
        
      </div>
    </div>
  );
}
