"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import "./workspace.css";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import HybridIndexChecker from "@/components/index-checker/HybridIndexChecker";

type AuditRow = {
  requestedUrl: string; finalUrl?: string; httpStatus?: number; title?: string;
  metaDescription?: string; h1?: string; canonical?: string; robotsMeta?: string;
  xRobots?: string; robotsTxt?: string; noindex?: boolean; indexStatus?: string;
  issue?: string; error?: string;
  backlink?: { checked: boolean; found: boolean; href: string; anchorText: string; rel: string; linkType: string; status?: string; targetUrl?: string; renderingMode?: string; renderingNote?: string };
};
type GscSite = { siteUrl: string; permissionLevel: string };
type Inspection = { verdict?: string; coverageState?: string; indexingState?: string; robotsTxtState?: string; pageFetchState?: string; googleCanonical?: string; userCanonical?: string; lastCrawlTime?: string; };

const MAX_URLS = 5000;
const CONCURRENCY = 4;

export default function IndexingoWorkspace() {
  const [raw, setRaw] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [monitorEnabled, setMonitorEnabled] = useState(true);
  const [results, setResults] = useState<AuditRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [message, setMessage] = useState("Add up to 5,000 public URLs to start a bulk technical audit.");
  const [connected, setConnected] = useState(false);
  const [sites, setSites] = useState<GscSite[]>([]);
  const [siteUrl, setSiteUrl] = useState("");
  const [inspectUrl, setInspectUrl] = useState("");
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [inspectError, setInspectError] = useState("");
  const [inspecting, setInspecting] = useState(false);
  const [loadingSites, setLoadingSites] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pausedRef = useRef(false);
  const cancelledRef = useRef(false);
  const resultsRef = useRef<AuditRow[]>([]);

  const urls = useMemo(() => {
    const unique = new Set<string>();
    raw.split(/[\n,\r]+/).forEach((item) => {
      const value = item.trim().replace(/^["']|["']$/g, "");
      if (/^https?:\/\//i.test(value)) unique.add(value);
    });
    return Array.from(unique);
  }, [raw]);

  async function loadSites() {
    setLoadingSites(true);
    try {
      const response = await fetch("/api/google/sites");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load properties.");
      const available = (data.sites || []) as GscSite[];
      setSites(available);
      setSiteUrl((current) => current || available[0]?.siteUrl || "");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load Search Console properties.");
    } finally { setLoadingSites(false); }
  }

  useEffect(() => {
    fetch("/api/google/status").then((r) => r.json()).then((data) => {
      setConnected(Boolean(data.connected));
      if (data.connected) void loadSites();
    }).catch(() => setConnected(false));
    const params = new URLSearchParams(window.location.search);
    if (params.get("gsc") === "connected") setMessage("Google Search Console connected. Choose a property to inspect URLs.");
    if (params.get("gsc") && params.get("gsc") !== "connected") setMessage("Google connection did not complete. Check OAuth configuration and try again.");
  }, []);

  function importFile(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const found = text.match(/https?:\/\/[^\s,"'<>]+/gi) || [];
      const unique = Array.from(new Set(found.map((url) => url.replace(/[)\]}]+$/, ""))));
      setRaw(unique.slice(0, MAX_URLS).join("\n"));
      setMessage(`Imported ${unique.length.toLocaleString()} URL(s). The workspace accepts up to ${MAX_URLS.toLocaleString()} unique URLs per run.`);
    };
    reader.readAsText(file);
    eventReset(fileRef.current);
  }

  function eventReset(input: HTMLInputElement | null) { if (input) input.value = ""; }

  async function runAudit() {
    if (busy || !urls.length) return;
    if (!targetUrl.trim()) { setMessage("Enter your destination website/page URL first. Backlink detection cannot run without a target."); return; }
    try { new URL(targetUrl.trim()); } catch { setMessage("Enter a valid destination URL, including https://."); return; }
    if (urls.length > MAX_URLS) { setMessage(`Limit reached: reduce your list to ${MAX_URLS.toLocaleString()} URLs.`); return; }
    setBusy(true); setPaused(false); pausedRef.current = false; cancelledRef.current = false;
    setCompleted(0); setInspection(null);
    const output: AuditRow[] = new Array(urls.length);
    resultsRef.current = output;
    setResults([]);
    setMessage(`Starting a controlled bulk audit of ${urls.length.toLocaleString()} URLs with ${CONCURRENCY} concurrent checks…`);
    let cursor = 0;
    let done = 0;
    const worker = async () => {
      while (true) {
        while (pausedRef.current && !cancelledRef.current) await new Promise((resolve) => setTimeout(resolve, 250));
        if (cancelledRef.current) return;
        const index = cursor++;
        if (index >= urls.length) return;
        const url = urls[index];
        let row: AuditRow;
        try {
          const response = await fetch("/api/audit", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url, targetUrl: targetUrl.trim() })
          });
          const data = await response.json();
          row = response.ok ? data : { requestedUrl: url, error: data.error || "Audit failed", indexStatus: "unverified" };
        } catch (error) {
          row = { requestedUrl: url, error: error instanceof Error ? error.message : "Request failed", indexStatus: "unverified" };
        }
        output[index] = row;
        resultsRef.current = output;
        done += 1;
        setCompleted(done);
        setResults(output.filter(Boolean));
        if (done % 10 === 0 || done === urls.length) setMessage(`Audited ${done.toLocaleString()} of ${urls.length.toLocaleString()} URLs. Google index status remains unverified until checked in Search Console.`);
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, urls.length) }, () => worker()));
    setBusy(false); setPaused(false); setPausedState(false);
    setResults(output.filter(Boolean));
    setMessage(cancelledRef.current
      ? `Audit stopped by you after ${done.toLocaleString()} of ${urls.length.toLocaleString()} URLs. Completed results are available to export.`
      : `Technical audit complete: ${done.toLocaleString()} of ${urls.length.toLocaleString()} URLs checked. Google indexing was not requested or confirmed.`);
  }

  function setPausedState(value: boolean) { pausedRef.current = value; setPaused(value); }

  function exportCsv() {
    if (!results.length) return;
    const columns = ["requestedUrl","finalUrl","httpStatus","targetUrl","backlinkStatus","backlinkFound","backlinkHref","anchorText","linkRel","linkType","renderingMode","renderingNote","title","metaDescription","h1","canonical","robotsMeta","xRobots","robotsTxt","noindex","indexStatus","issue","error"];
    const escape = (value: unknown) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
    const csv = [columns.join(","), ...results.map((row) => columns.map((key) => {
      const nested: Record<string, unknown> = {
        targetUrl: row.backlink?.targetUrl, backlinkStatus: row.backlink?.status,
        backlinkFound: row.backlink?.found, backlinkHref: row.backlink?.href,
        anchorText: row.backlink?.anchorText, linkRel: row.backlink?.rel, linkType: row.backlink?.linkType, renderingMode: row.backlink?.renderingMode, renderingNote: row.backlink?.renderingNote
      };
      const value = key in nested ? nested[key] : (row as unknown as Record<string, unknown>)[key];
      return escape(value);
    }).join(","))].join("\n");
    const blobUrl = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = blobUrl; link.download = "indexingo-bulk-audit.csv"; link.click();
    URL.revokeObjectURL(blobUrl);
  }

  async function inspectInGoogle() {
    if (!inspectUrl.trim() || !siteUrl || inspecting) return;
    setInspecting(true); setInspection(null); setInspectError("");
    try {
      const response = await fetch("/api/google/inspect", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: inspectUrl.trim(), siteUrl })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Inspection failed.");
      setInspection(data.result?.indexStatusResult || {});
    } catch (error) { setInspectError(error instanceof Error ? error.message : "Google inspection failed."); }
    finally { setInspecting(false); }
  }

  async function disconnectGoogle() {
    await fetch("/api/google/disconnect", { method: "POST" });
    setConnected(false); setSites([]); setSiteUrl(""); setInspection(null);
    setMessage("Google Search Console disconnected from this browser.");
  }

  const progress = urls.length ? Math.round((completed / urls.length) * 100) : 0;
  const auditInsights = useMemo(() => {
    const checked = results.filter((row) => !row.error);
    const blocked = checked.filter((row) => row.noindex || (row.httpStatus ?? 0) >= 400 || row.robotsTxt === "unreachable");
    const linkFound = checked.filter((row) => row.backlink?.found);
    const attention = checked.filter((row) => row.error || row.noindex || (row.httpStatus ?? 0) >= 400 || (row.backlink?.checked && !row.backlink.found));
    const linkMissing = checked.filter((row) => row.backlink?.status === "missing");
    const linkBlocked = checked.filter((row) => ["blocked", "not_found", "source_unavailable"].includes(row.backlink?.status || ""));
    const unsupported = checked.filter((row) => row.backlink?.status === "unsupported_content");
    return { checked: checked.length, blocked: blocked.length, linkFound: linkFound.length, linkMissing: linkMissing.length, linkBlocked, unsupported: unsupported.length, attention: attention.length, unverified: results.length };
  }, [results]);

  return (
    <main className="workspace-page">
      <div className="workspace-wrap">
        <HybridIndexChecker />
        
        <section className="workspace-intro">
          <span className="workspace-eyebrow">BULK AUDIT + GOOGLE SEARCH CONSOLE</span>
          <h1>One workspace.<br/><span>5,000 URLs in a batch.</span></h1>
          <p>Audit backlink pages at scale, then inspect pages belonging to Search Console properties you manage. Technical checks and Google's index data are kept separate.</p>
          <div className="workspace-chips"><span>Up to 5,000 URLs</span><span>4 controlled workers</span><span>Verified GSC data</span></div>
        </section>

        <section className="bulk-card">
          <div className="card-heading"><div><span className="card-kicker">01 / BULK BACKLINK AUDIT</span><h2>Audit up to 5,000 URLs</h2><p>Paste one URL per line or import a CSV/TXT file. Checks run with limited concurrency to avoid flooding the service.</p></div><span className="limit-pill">{urls.length.toLocaleString()} / {MAX_URLS.toLocaleString()}</span></div>
          <label className="backlink-target-field">YOUR WEBSITE / DESTINATION URL <span aria-hidden="true">*</span><input type="url" required value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} placeholder="https://theglamsutra.com/" aria-label="Required target URL to look for in backlink pages"/><span>Required: enter the exact page your backlinks should point to. www/non-www and trailing-slash differences are normalized; query parameters are ignored.</span></label><textarea value={raw} onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setRaw(e.target.value)} placeholder={"https://publisher.example/article\nhttps://directory.example/profile\nhttps://blog.example/post"} aria-label="Bulk backlink source URLs"/>
          <div className="bulk-actions">
            <button className="secondary-action" onClick={() => fileRef.current?.click()}>＋ Import CSV / TXT</button>
            <input ref={fileRef} hidden type="file" accept=".csv,.txt" onChange={(e) => importFile(e.target.files?.[0])}/>
            <button className="secondary-action" onClick={() => setRaw("")} disabled={!raw || busy}>Clear list</button>
            {!busy ? <button className="primary-action" onClick={runAudit} disabled={!urls.length || !targetUrl.trim()}>Run backlink audit →</button> :
              <><button className="secondary-action" onClick={() => setPausedState(!paused)}>{paused ? "Resume" : "Pause"}</button><button className="danger-action" onClick={() => { cancelledRef.current = true; pausedRef.current = false; setPaused(false); }}>Stop</button></>}
          </div>
          <div className="progress-meta"><span>{message}</span><b>{progress}%</b></div><div className="progress-rail"><i style={{width: progress + "%"}}/></div>
          <p className="muted-copy">Backlink detection checks the publisher HTML response. JavaScript-injected links may require a separate browser-rendered scan and are not counted as confirmed or missing here.</p>
          <div className="results-toolbar"><b>Audit results <small>{results.length.toLocaleString()} completed</small></b><button className="secondary-action" onClick={exportCsv} disabled={!results.length}>↓ Export CSV</button></div>
          {results.length > 0 && <section className="audit-insights" aria-label="Audit insights">
            <div className="audit-insights-heading"><div><span className="card-kicker">LIVE AUDIT SNAPSHOT</span><h3>What needs your attention?</h3><p>Technical signals only — Google indexing is not inferred from these checks.</p></div><span className="audit-snapshot-count">{auditInsights.unverified} scanned</span></div>
            <div className="audit-insight-grid">
              <div className="audit-insight-tile"><span className="audit-insight-icon">✓</span><strong>{auditInsights.checked}</strong><small>Pages checked</small></div>
              <div className="audit-insight-tile"><span className="audit-insight-icon">↗</span><strong>{auditInsights.linkFound}</strong><small>Backlinks found</small></div>
              <div className="audit-insight-tile"><span className="audit-insight-icon">−</span><strong>{auditInsights.linkMissing}</strong><small>Target link missing</small></div>
              <div className="audit-insight-tile"><span className="audit-insight-icon">!</span><strong>{auditInsights.linkBlocked.length}</strong><small>Publisher blocked/unavailable</small></div>
              <div className="audit-insight-tile"><span className="audit-insight-icon">▤</span><strong>{auditInsights.unsupported}</strong><small>Non-HTML / unsupported</small></div>
              <div className="audit-insight-tile"><span className="audit-insight-icon">!</span><strong>{auditInsights.attention}</strong><small>Need attention</small></div>
              <div className="audit-insight-tile"><span className="audit-insight-icon">⊘</span><strong>{auditInsights.blocked}</strong><small>Possible blockers</small></div>
            </div>
            <div className="audit-insight-foot">Google index status: <b>Unverified</b> unless checked against an accessible Search Console property.</div>
          </section>}
          {results.length ? <div className="audit-table-wrap"><table className="audit-table"><thead><tr><th>Backlink URL</th><th>HTTP</th><th>Link check</th><th>Finding</th><th>Next action</th><th>Google status</th></tr></thead><tbody>{results.map((row, i) => <tr key={row.requestedUrl + i}><td><a href={row.requestedUrl} target="_blank" rel="noreferrer">{row.requestedUrl}</a></td><td>{row.httpStatus ?? "—"}</td><td>{row.backlink?.status === "found" ? `${row.backlink.linkType} · ${row.backlink.anchorText || "link found"}` : row.backlink?.status === "missing" ? "Target link missing in fetched HTML" : row.backlink?.status === "blocked" ? "HTTP 403 · blocked" : row.backlink?.status === "not_found" ? "HTTP 404 · not found" : row.backlink?.status === "source_unavailable" ? "Publisher HTTP error" : row.backlink?.status === "unsupported_content" ? "Non-HTML / unsupported" : "Not checked"}</td><td>{row.error || row.issue || "No obvious technical issue"}</td><td><div className="action-hint"><strong>{row.error ? "Resolve audit error" : row.backlink?.status === "blocked" ? "Publisher blocks automated access (403)" : row.backlink?.status === "not_found" ? "Publisher page not found (404)" : row.backlink?.status === "source_unavailable" ? "Publisher returned an HTTP error" : row.backlink?.status === "unsupported_content" ? "Unsupported publisher content" : row.noindex ? "Ask publisher to review noindex" : row.backlink?.status === "missing" ? "Backlink not found in fetched HTML" : row.backlink?.found && ["nofollow","sponsored","ugc"].includes(row.backlink.linkType) ? "Review link attribute with publisher" : row.backlink?.found ? "Link found — improve discovery signals" : "Review page content & crawl access"}</strong>{row.error ? "Retry when the source page is publicly reachable." : row.backlink?.status === "blocked" ? "The publisher returned 403. Automated access is denied; open the page manually or ask the publisher about crawler access." : row.backlink?.status === "not_found" ? "The publisher returned 404. Confirm the URL or request a live replacement." : row.backlink?.status === "source_unavailable" ? "The publisher returned an HTTP error. Try again later or check the page manually." : row.backlink?.status === "unsupported_content" ? "This URL did not return HTML, so HTML backlink detection cannot inspect its links." : row.noindex ? "Only the publisher can change page-level indexing directives." : row.backlink?.status === "missing" ? "No matching anchor was found in the fetched HTML. JavaScript-rendered links may not be visible to this HTML-only check." : row.backlink?.found ? "Link confirmed in fetched HTML. Review rel attributes; Google indexing remains a separate question." : "Check the publisher’s robots rules, canonical and content quality. Use Search Console only if you manage that property."}</div></td><td><span className="unverified-label">Unverified</span></td></tr>)}</tbody></table></div> : <div className="empty-results">Your completed URL checks will appear here.</div>}
          <div className="workflow-note"><b>What Indexingo can do:</b> verify that a backlink is present, check common crawl/indexability signals, and give you a practical publisher follow-up. <b>What it cannot do:</b> force Google to index a third-party page or request indexing through your Search Console for a property you do not manage.</div><p className="fine-print">This is a technical audit, not a Google indexing request. Third-party backlink pages can be audited publicly, but their Google index status cannot be verified through your Search Console unless the property is accessible to your connected account.</p>
        </section>

        <section className="bulk-card gsc-card">
          <div className="card-heading"><div><span className="card-kicker">02 / GOOGLE SEARCH CONSOLE</span><h2>Verify Google index status</h2><p>Connect the Google account that manages your website properties. Indexingo uses Google's read-only URL Inspection API.</p></div><span className={connected ? "connected-pill" : "limit-pill"}>{connected ? "Connected" : "Not connected"}</span></div>
          {!connected ? <div className="connect-panel"><div><b>Connect a Google account</b><p>OAuth credentials must first be configured in your Vercel project environment variables.</p></div><a className="primary-action" href="/api/google/connect">Connect Search Console ↗</a></div> :
            <div className="gsc-controls">
              <div className="gsc-topline"><label>Search Console property<select value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} disabled={loadingSites}><option value="">{loadingSites ? "Loading properties…" : "Select a property"}</option>{sites.map((site) => <option key={site.siteUrl} value={site.siteUrl}>{site.siteUrl} — {site.permissionLevel}</option>)}</select></label><button className="secondary-action" onClick={loadSites} disabled={loadingSites}>↻ Refresh</button><button className="secondary-action" onClick={disconnectGoogle}>Disconnect</button></div>
              <label>URL to inspect<input value={inspectUrl} onChange={(e) => setInspectUrl(e.target.value)} placeholder="https://your-verified-site.com/page"/></label>
              <button className="primary-action" onClick={inspectInGoogle} disabled={!siteUrl || !inspectUrl.trim() || inspecting}>{inspecting ? "Inspecting…" : "Inspect Google index →"}</button>
              {inspectError && <p className="error-message">{inspectError}</p>}
              {inspection && <div className="inspection-result"><span className="card-kicker">GOOGLE INDEX DATA</span><h3>{inspection.verdict || "No verdict returned"}</h3><dl><div><dt>Coverage</dt><dd>{inspection.coverageState || "—"}</dd></div><div><dt>Indexing state</dt><dd>{inspection.indexingState || "—"}</dd></div><div><dt>Robots.txt</dt><dd>{inspection.robotsTxtState || "—"}</dd></div><div><dt>Page fetch</dt><dd>{inspection.pageFetchState || "—"}</dd></div><div><dt>Google canonical</dt><dd>{inspection.googleCanonical || "—"}</dd></div><div><dt>Last crawl</dt><dd>{inspection.lastCrawlTime ? new Date(inspection.lastCrawlTime).toLocaleString() : "—"}</dd></div></dl></div>}
            </div>}
          <p className="fine-print">Google's URL Inspection API reports the last indexed view; it is not a live indexing request. The API is read-only and subject to Google's per-property quotas. Indexingo does not use the restricted Indexing API for ordinary backlink URLs.</p>
        </section>

        <section className="bulk-card">
          <div className="card-heading"><div><span className="card-kicker">03 / BACKLINK PORTFOLIO</span><h2>Track saved backlinks</h2><p>Save backlink source pages, recheck whether your link is still live, and review technical indexability signals over time.</p></div><span className="connected-pill">Monitor</span></div>
          <div className="connect-panel"><div><b>Open your backlink monitor</b><p>Manage your saved backlink portfolio, run live rechecks, pause monitoring, and export or review each source page.</p></div><a className="primary-action" href="/backlinks">Open backlink monitor ↗</a></div>
        </section>

        
      </div>
    </main>
  );
}
