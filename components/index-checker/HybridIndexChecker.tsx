"use client";

import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import "./index-checker.css";

type CheckStatus = "indexed" | "not_indexed" | "not_confirmed" | "error";
type CheckRow = {
  url: string;
  status: CheckStatus;
  source: "search_console" | "google_search";
  checkedAt: string;
  detail: string;
  matchedUrl?: string;
  verdict?: string;
  lastCrawlTime?: string;
};
type HistoryRun = { id: string; createdAt: string; mode: string; count: number; indexed: number; notIndexed: number; notConfirmed: number };

const MAX_INPUT = 5000;
const MAX_BATCH = 6;
const HISTORY_KEY = "indexingo.hybrid-index-checker.history.v1";

function normalizeUrl(value: string) {
  try {
    const url = new URL(value);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    if ((url.protocol === "https:" && url.port === "443") || (url.protocol === "http:" && url.port === "80")) url.port = "";
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString().replace(/\/$/, url.pathname === "/" ? "/" : "");
  } catch { return value; }
}

function extractUrls(text: string) {
  const matches = text.match(/https?:\\/\\/[^\\s,"'<>]+/gi) || [];
  const valid = matches.map((item) => item.replace(/[)\\]}]+$/, "").trim()).filter((item) => {
    try {
      const url = new URL(item);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
    } catch { return false; }
  });
  return Array.from(new Set(valid)).slice(0, MAX_INPUT);
}

function downloadCsv(rows: CheckRow[]) {
  const columns = ["url", "status", "source", "checkedAt", "detail", "matchedUrl", "verdict", "lastCrawlTime"];
  const cell = (value: unknown) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const csv = [columns.join(","), ...rows.map((row) => columns.map((key) => cell((row as unknown as Record<string, unknown>)[key])).join(","))].join("\r\n");
  const blobUrl = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = blobUrl;
  anchor.download = "indexingo-google-index-results.csv";
  anchor.click();
  URL.revokeObjectURL(blobUrl);
}

export default function HybridIndexChecker() {
  const [raw, setRaw] = useState("");
  const [mode, setMode] = useState<"google_search" | "search_console">("google_search");
  const [siteUrl, setSiteUrl] = useState("");
  const [sites, setSites] = useState<Array<{ siteUrl: string; permissionLevel: string }>>([]);
  const [connected, setConnected] = useState(false);
  const [loadingSites, setLoadingSites] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("Paste URLs, import a CSV/TXT file, or upload an XML sitemap.");
  const [rows, setRows] = useState<CheckRow[]>([]);
  const [filter, setFilter] = useState<"all" | CheckStatus>("all");
  const [history, setHistory] = useState<HistoryRun[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);

  const urls = useMemo(() => extractUrls(raw), [raw]);
  const visibleRows = useMemo(() => filter === "all" ? rows : rows.filter((row) => row.status === filter), [rows, filter]);
  const counts = useMemo(() => ({
    indexed: rows.filter((row) => row.status === "indexed").length,
    notIndexed: rows.filter((row) => row.status === "not_indexed").length,
    notConfirmed: rows.filter((row) => row.status === "not_confirmed").length,
    errors: rows.filter((row) => row.status === "error").length
  }), [rows]);

  useEffect(() => {
    try { setHistory(JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]")); } catch { setHistory([]); }
    fetch("/api/google/status").then((response) => response.json()).then((data) => {
      setConnected(Boolean(data.connected));
      if (data.connected) {
        setLoadingSites(true);
        fetch("/api/google/sites").then((response) => response.json()).then((data) => {
          const available = data.sites || [];
          setSites(available);
          setSiteUrl(available[0]?.siteUrl || "");
        }).catch(() => setSites([])).finally(() => setLoadingSites(false));
      }
    }).catch(() => setConnected(false));
  }, []);

  function importFile(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || "");
      let found: string[] = [];
      if (file.name.toLowerCase().endsWith(".xml") || content.trim().startsWith("<?xml") || content.includes("<urlset")) {
        try {
          const xml = new DOMParser().parseFromString(content, "application/xml");
          if (xml.querySelector("parsererror")) throw new Error("Invalid XML sitemap.");
          if (xml.documentElement.localName.toLowerCase() === "sitemapindex") {
            setMessage("This is a sitemap index. Open its child sitemap XML files and import each child sitemap to load page URLs.");
            return;
          }
          found = Array.from(xml.getElementsByTagNameNS("*", "loc")).map((node) => node.textContent?.trim() || "");
        } catch {
          setMessage("Could not parse this XML file. Upload a valid sitemap.xml or sitemap index.");
          return;
        }
      } else {
        found = extractUrls(content);
      }
      const unique = Array.from(new Set(found.filter((url) => {
        try { return ["http:", "https:"].includes(new URL(url).protocol); } catch { return false; }
      }))).slice(0, MAX_INPUT);
      setRaw(unique.join("\n"));
      setMessage("Imported " + unique.length.toLocaleString() + " unique URL(s).");
    };
    reader.readAsText(file);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function runChecks() {
    if (busy || !urls.length) return;
    if (urls.length > MAX_INPUT) { setMessage("Maximum " + MAX_INPUT.toLocaleString() + " unique URLs per input."); return; }
    if (mode === "search_console" && (!connected || !siteUrl)) {
      setMessage("Connect Google Search Console and select a property you manage before using authoritative inspection.");
      return;
    }
    setBusy(true);
    cancelRef.current = false;
    setProgress(0);
    setRows([]);
    const collected: CheckRow[] = [];
    const batches = Math.ceil(urls.length / MAX_BATCH);
    try {
      for (let batch = 0; batch < batches; batch++) {
        if (cancelRef.current) break;
        const chunk = urls.slice(batch * MAX_BATCH, (batch + 1) * MAX_BATCH);
        setMessage("Checking batch " + (batch + 1) + " of " + batches + " (" + chunk.length + " URLs)…");
        const response = await fetch("/api/index-checker/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ urls: chunk, mode, siteUrl: mode === "search_console" ? siteUrl : undefined })
        });
        const data = await response.json();
        if (!response.ok) {
          const errorRows = chunk.map((url) => ({ url, status: "error" as const, source: mode, checkedAt: new Date().toISOString(), detail: data.error || "Verification request failed." }));
          collected.push(...errorRows);
        } else {
          collected.push(...(data.results as CheckRow[]));
        }
        setRows([...collected]);
        setProgress(Math.round((collected.length / urls.length) * 100));
      }
      const completed = [...collected];
      if (completed.length) {
        const run: HistoryRun = {
          id: String(Date.now()), createdAt: new Date().toISOString(), mode,
          count: completed.length,
          indexed: completed.filter((row) => row.status === "indexed").length,
          notIndexed: completed.filter((row) => row.status === "not_indexed").length,
          notConfirmed: completed.filter((row) => row.status === "not_confirmed" || row.status === "error").length
        };
        const next = [run, ...history].slice(0, 20);
        setHistory(next);
        try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch {}
      }
      setMessage(cancelRef.current
        ? "Stopped. " + collected.length + " completed result(s) are available."
        : "Finished " + collected.length.toLocaleString() + " URL check(s). Results are ready to filter or export.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Verification failed.");
    } finally { setBusy(false); }
  }

  function clearHistory() {
    setHistory([]);
    try { localStorage.removeItem(HISTORY_KEY); } catch {}
  }

  return (
    <section className="hybrid-checker">
      <div className="hybrid-heading">
        <div><span className="hybrid-kicker">NEW · HYBRID GOOGLE INDEX CHECKER</span><h2>Bulk Google Index Checker</h2>
          <p>Check pages you own with Search Console, and look for third-party backlink URLs in Google Search results through a configured SERP provider.</p></div>
        <span className="hybrid-limit">Up to {MAX_INPUT.toLocaleString()} URLs · {MAX_BATCH} per batch</span>
      </div>

      <div className="hybrid-mode-grid">
        <button type="button" className={"hybrid-mode " + (mode === "google_search" ? "active" : "")} onClick={() => setMode("google_search")}>
          <b>Google Search · Third-party URLs</b><span>Find an exact URL among Google organic results. A missing result is Not Confirmed, never assumed Not Indexed.</span>
        </button>
        <button type="button" className={"hybrid-mode " + (mode === "search_console" ? "active" : "")} onClick={() => setMode("search_console")}>
          <b>Search Console · Owned properties</b><span>Use Google's URL Inspection API for verified properties you manage.</span>
        </button>
      </div>

      {mode === "google_search" ? <div className="hybrid-provider-note"><b>Google Search provider:</b> server-side SERP integration requires <code>SERPAPI_API_KEY</code>. Direct Google result-page scraping is intentionally not used because it is unreliable and can trigger bot checks.</div> :
        <div className="hybrid-provider-note"><b>Search Console:</b> {connected ? "Google account connected." : "Not connected yet."} {connected ? <label>Property<select value={siteUrl} onChange={(event) => setSiteUrl(event.target.value)} disabled={loadingSites}><option value="">Select a property</option>{sites.map((site) => <option key={site.siteUrl} value={site.siteUrl}>{site.siteUrl} · {site.permissionLevel}</option>)}</select></label> : <a href="/api/google/connect">Connect Google Search Console ↗</a>}</div>}

      <textarea className="hybrid-url-input" value={raw} onChange={(event: ChangeEvent<HTMLTextAreaElement>) => setRaw(event.target.value)} placeholder={"Paste URLs here, one per line…\nhttps://publisher.example/article\nhttps://directory.example/profile"} aria-label="URLs to check for Google indexing" />
      <div className="hybrid-actions">
        <button type="button" className="hybrid-secondary" onClick={() => fileRef.current?.click()}>Import CSV / TXT / XML sitemap</button>
        <input ref={fileRef} type="file" accept=".csv,.txt,.xml" hidden onChange={(event) => importFile(event.target.files?.[0])} />
        <span className="hybrid-url-count">{urls.length.toLocaleString()} / {MAX_INPUT.toLocaleString()} URLs</span>
        <button type="button" className="hybrid-secondary" disabled={!raw || busy} onClick={() => { setRaw(""); setRows([]); }}>Clear</button>
        {busy ? <button type="button" className="hybrid-stop" onClick={() => { cancelRef.current = true; }}>Stop after current batch</button> :
          <button type="button" className="hybrid-primary" disabled={!urls.length || (mode === "search_console" && (!connected || !siteUrl))} onClick={runChecks}>Check Google Index →</button>}
      </div>
      <div className="hybrid-progress-label"><span>{message}</span><b>{progress}%</b></div><div className="hybrid-progress"><i style={{ width: progress + "%" }} /></div>

      {rows.length > 0 && <>
        <div className="hybrid-stats">
          <div><strong>{rows.length}</strong><span>Checked</span></div>
          <div><strong>{counts.indexed}</strong><span>Indexed</span></div>
          <div><strong>{counts.notIndexed}</strong><span>Not Indexed</span></div>
          <div><strong>{counts.notConfirmed}</strong><span>Not Confirmed</span></div>
          <div><strong>{counts.errors}</strong><span>Errors</span></div>
        </div>
        <div className="hybrid-results-toolbar">
          <label>Filter results<select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)}>
            <option value="all">All statuses</option><option value="indexed">Indexed</option><option value="not_indexed">Not Indexed</option><option value="not_confirmed">Not Confirmed</option><option value="error">Errors</option>
          </select></label>
          <button type="button" className="hybrid-secondary" onClick={() => downloadCsv(visibleRows)}>Export filtered CSV</button>
          <button type="button" className="hybrid-secondary" onClick={() => downloadCsv(rows)}>Export all CSV</button>
        </div>
        <div className="hybrid-table-wrap"><table><thead><tr><th>URL</th><th>Index status</th><th>Verification source</th><th>Details</th><th>Checked at</th></tr></thead>
          <tbody>{visibleRows.map((row, index) => <tr key={row.url + index}><td><a href={row.url} target="_blank" rel="noreferrer">{row.url}</a></td>
            <td><span className={"hybrid-status " + row.status}>{row.status.replace("_", " ")}</span></td>
            <td>{row.source === "search_console" ? "Google Search Console" : "Google Search results"}</td>
            <td>{row.detail}{row.matchedUrl ? <><br /><a href={row.matchedUrl} target="_blank" rel="noreferrer">Matched result ↗</a></> : null}{row.verdict ? <small className="hybrid-detail-sub">Verdict: {row.verdict}</small> : null}{row.lastCrawlTime ? <small className="hybrid-detail-sub">Last crawl: {new Date(row.lastCrawlTime).toLocaleString()}</small> : null}</td>
            <td>{new Date(row.checkedAt).toLocaleString()}</td></tr>)}</tbody></table></div>
        <p className="hybrid-disclaimer">Google Search results are not a complete or authoritative index database. A URL not found in the returned results is labelled Not Confirmed. Search Console is authoritative for properties available to the connected account. API quotas apply.</p>
      </>}

      <div className="hybrid-history">
        <div><b>Recent check history</b><button type="button" onClick={clearHistory} disabled={!history.length}>Clear history</button></div>
        {history.length ? <ul>{history.map((run) => <li key={run.id}><span>{new Date(run.createdAt).toLocaleString()} · {run.mode === "search_console" ? "Search Console" : "Google Search"}</span><b>{run.count} URLs</b><small>{run.indexed} indexed · {run.notIndexed} not indexed · {run.notConfirmed} not confirmed</small></li>)}</ul> : <p>Completed runs in this browser will appear here. History is stored locally on this device.</p>}
      </div>
    </section>
  );
}
