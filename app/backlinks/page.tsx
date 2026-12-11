"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import "./backlinks.css";

type Monitor = {
  id: string; source_url: string; target_url: string; anchor_text: string | null;
  is_active: boolean; last_checked_at: string | null; next_check_at: string | null;
  last_result: { httpStatus?: number; noindex?: boolean; backlink?: { found?: boolean; linkType?: string; anchorText?: string } } | null;
  last_error: string | null; created_at: string;
};

export default function BacklinkMonitorPage() {
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [raw, setRaw] = useState("");
  const [targetUrl, setTargetUrl] = useState("");
  const [monitors, setMonitors] = useState<Monitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [importProgress, setImportProgress] = useState("");
  const [activeId, setActiveId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const urls = useMemo(() => Array.from(new Set(raw.split(/[\r\n,]+/).map((v) => v.trim()).filter((v) => v.startsWith("https://") || v.startsWith("http://")))), [raw]);

  const request = useCallback(async (path: string, init: RequestInit = {}) => {
    const response = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(init.headers || {}) },
      cache: "no-store"
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed.");
    return data;
  }, [token]);

  const loadMonitors = useCallback(async () => {
    if (!token) { setMonitors([]); setLoading(false); return; }
    setLoading(true);
    try { const data = await request("/api/backlinks/monitor"); setMonitors(data.monitors || []); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not load monitors."); }
    finally { setLoading(false); }
  }, [request, token]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setLoading(false); return; }
    void supabase.auth.getSession().then(({ data }) => {
      setToken(data.session?.access_token || "");
      setEmail(data.session?.user?.email || "");
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setToken(session?.access_token || "");
      setEmail(session?.user?.email || "");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => { void loadMonitors(); }, [loadMonitors]);

  async function addMonitors() {
    if (!token) { setError("Please sign in to save backlink monitors."); return; }
    if (!targetUrl.trim() || !urls.length || busy) return;
    if (urls.length > 2000) { setError("Import up to 2,000 source URLs at a time."); return; }
    setBusy(true); setError(""); setNotice(""); setImportProgress("");
    let saved = 0;
    try {
      const batchSize = 500;
      const batches = Math.ceil(urls.length / batchSize);
      for (let i = 0; i < urls.length; i += batchSize) {
        const batch = urls.slice(i, i + batchSize).map((sourceUrl) => ({ sourceUrl, targetUrl: targetUrl.trim() }));
        setImportProgress(`Importing batch ${Math.floor(i / batchSize) + 1} of ${batches}…`);
        const result = await request("/api/backlinks/monitor/import", { method: "POST", body: JSON.stringify({ items: batch }) });
        saved += Number(result.insertedCount || 0);
      }
      setRaw("");
      await loadMonitors();
      setNotice(`Import complete: ${saved} new backlink(s) added; ${urls.length - saved} duplicate(s) skipped. Daily checks are queued automatically.`);
    } catch (caught) {
      await loadMonitors();
      setError(caught instanceof Error ? `${caught.message} Imported ${saved} so far; retrying the same list will skip duplicates.` : "Bulk import failed.");
    } finally { setBusy(false); setImportProgress(""); }
  }

  async function recheck(id: string) {
    setActiveId(id); setError(""); setNotice("");
    try {
      const data = await request("/api/backlinks/monitor", { method: "PATCH", body: JSON.stringify({ id, action: "recheck" }) });
      setNotice(data.result?.backlink?.found ? "Backlink found on the source page. This does not confirm search-engine indexing." : "Recheck complete. Review the technical signals; indexing remains unverified.");
      await loadMonitors();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Recheck failed."); }
    finally { setActiveId(""); }
  }

  async function toggle(monitor: Monitor) {
    try {
      await request("/api/backlinks/monitor", { method: "PATCH", body: JSON.stringify({ id: monitor.id, action: "toggle", isActive: !monitor.is_active }) });
      await loadMonitors();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not update monitor."); }
  }

  async function remove(id: string) {
    try {
      await request("/api/backlinks/monitor", { method: "DELETE", body: JSON.stringify({ id }) });
      setMonitors((items) => items.filter((item) => item.id !== id));
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not delete monitor."); }
  }

  const foundCount = monitors.filter((m) => m.last_result?.backlink?.found).length;
  const checkedCount = monitors.filter((m) => m.last_checked_at).length;

  return (
    <main className="backlink-monitor-page">
      <div className="backlink-monitor-wrap">
        
        <section className="bm-hero">
          <span className="bm-eyebrow">INDEXINGO · BACKLINK OPERATIONS</span>
          <h1>Track every backlink.<br/><span>Know what changed.</span></h1>
          <p>Save backlink source pages, verify the link is live, and monitor crawl-related technical signals. Google indexing status is only available for Search Console properties you manage.</p>
          <div className="bm-stats">
            <div><strong>{monitors.length}</strong><span>Tracked backlinks</span></div>
            <div><strong>{checkedCount}</strong><span>Checked at least once</span></div>
            <div><strong>{foundCount}</strong><span>Last check found link</span></div>
          </div>
        </section>

        {!token ? <section className="bm-card bm-signin"><h2>Sign in required</h2><p>Your backlink monitor list is private to your Indexingo account.</p><a className="bm-primary" href="/account?next=%2Fbacklinks">Sign in to continue ↗</a></section> : <>
          <div className="bm-account">Signed in as <strong>{email || "your account"}</strong></div>
          <section className="bm-card">
            <span className="bm-kicker">01 / ADD BACKLINKS</span><h2>Start monitoring</h2>
            <p>Paste the public pages where your backlink appears. Add the destination URL on your website so Indexingo can check whether the link is present.</p>
            <label>YOUR DESTINATION PAGE<input value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} placeholder="https://yourdomain.com/landing-page"/></label>
            <label>IMPORT TXT / CSV FILE<input type="file" accept=".txt,.csv,text/plain,text/csv" onChange={async (e) => { const file = e.currentTarget.files?.[0]; if (file) setRaw(await file.text()); }} /></label>
            <label>BACKLINK SOURCE PAGES · ONE URL PER LINE<textarea rows={6} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder={"https://publisher.example/article\nhttps://directory.example/profile\nhttps://blog.example/post"}/></label>
            <div className="bm-actions"><span>{urls.length.toLocaleString()} unique URL(s) · up to 2,000 per import {importProgress ? `· ${importProgress}` : ""}</span><button className="bm-primary" onClick={addMonitors} disabled={busy || !targetUrl.trim() || !urls.length || urls.length > 2000}>{busy ? "Importing…" : "Import & monitor →"}</button></div>
          </section>

          <section className="bm-card">
            <div className="bm-list-heading"><div><span className="bm-kicker">02 / MONITORING LIST</span><h2>Your backlink portfolio</h2></div><button className="bm-secondary" onClick={loadMonitors} disabled={loading}>↻ Refresh</button></div>
            {loading ? <p>Loading your saved backlinks…</p> : !monitors.length ? <div className="bm-empty">No backlinks saved yet. Add your source URLs above to start tracking.</div> :
              <div className="bm-table-wrap"><table><thead><tr><th>Source page</th><th>Destination</th><th>Live link check</th><th>Technical status</th><th>Last checked</th><th>Actions</th></tr></thead><tbody>
                {monitors.map((m) => <tr key={m.id}>
                  <td><a href={m.source_url} target="_blank" rel="noreferrer">{m.source_url}</a>{m.anchor_text ? <small>Anchor: {m.anchor_text}</small> : null}</td>
                  <td><a href={m.target_url} target="_blank" rel="noreferrer">{m.target_url}</a></td>
                  <td>{m.last_checked_at ? (m.last_result?.backlink?.found ? <b className="bm-good">Found · {m.last_result.backlink.linkType || "link"}</b> : <b className="bm-warn">Not found / unknown</b>) : <span>Not checked yet</span>}</td>
                  <td>{m.last_error ? <span className="bm-warn">{m.last_error}</span> : m.last_result?.noindex ? <span className="bm-warn">Noindex detected</span> : m.last_result?.httpStatus ? <span>{m.last_result.httpStatus} · technical check</span> : <span>Pending</span>}</td>
                  <td>{m.last_checked_at ? new Date(m.last_checked_at).toLocaleString() : "—"}</td>
                  <td><div className="bm-row-actions"><button onClick={() => recheck(m.id)} disabled={Boolean(activeId)}>{activeId === m.id ? "Checking…" : "Recheck"}</button><button onClick={() => toggle(m)}>{m.is_active ? "Pause" : "Resume"}</button><button onClick={() => remove(m.id)}>Delete</button></div></td>
                </tr>)}
              </tbody></table></div>}
          </section>
        </>}

        {error ? <div className="bm-alert bm-error" role="alert">{error}</div> : null}
        {notice ? <div className="bm-alert" role="status">{notice}</div> : null}
        <section className="bm-note"><strong>What these results mean</strong><p>IndexNow can notify participating engines only for a domain whose owner has published the verification key. Google URL Inspection can inspect pages only inside properties accessible to your connected Search Console account. A successful notification or live backlink check is not an indexing confirmation. DA/PA scores require a licensed metrics provider; Indexingo does not invent authority scores or promise indexing.</p></section>
        
      </div>
    </main>
  );
}
