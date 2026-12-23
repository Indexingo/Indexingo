"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type AccountSession = {
  session_id: string;
  user_agent: string;
  first_seen_at: string;
  last_seen_at: string;
  ended_at: string | null;
  isCurrent: boolean;
};

function deviceName(userAgent: string) {
  const ua = userAgent || "";
  const browser = /Edg\//.test(ua) ? "Microsoft Edge" : /Chrome\//.test(ua) ? "Google Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Windows NT/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Linux/.test(ua) ? "Linux" : "Unknown device";
  return browser + " · " + os;
}

export default function AccountSessionHistory() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [sessions, setSessions] = useState<AccountSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!supabase) throw new Error("Account service is not configured.");
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error("Sign in again to view session history.");
    const headers = { Authorization: "Bearer " + session.access_token };
    const recordResponse = await fetch("/api/account/sessions", { method: "POST", headers, cache: "no-store" });
    if (!recordResponse.ok) throw new Error("This browser session could not be recorded.");
    const response = await fetch("/api/account/sessions", { headers, cache: "no-store" });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Session history could not be loaded.");
    setSessions((result.sessions || []) as AccountSession[]);
  }, [supabase]);

  useEffect(() => {
    let active = true;
    void load().catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : "Session history could not be loaded.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load]);

  return <section className="account-form account-session-panel">
    <div className="account-security-section-heading">
      <div><span className="account-kicker">ACCOUNT ACTIVITY</span><h2>Recent sessions</h2></div>
      <button type="button" className="account-secondary-button" onClick={() => { setLoading(true); setError(""); void load().catch((cause) => setError(cause instanceof Error ? cause.message : "Could not refresh sessions.")).finally(() => setLoading(false)); }} disabled={loading}>Refresh</button>
    </div>
    <p className="field-hint">This list records browsers that have opened your account security area. It is app-observed activity, not a live inventory of every Supabase token. Use “Sign out of all sessions” to revoke refresh-token sessions.</p>
    {loading ? <p className="field-hint">Loading session history…</p> : sessions.length === 0 ? <p className="field-hint">No session activity has been recorded yet.</p> :
      <div className="account-session-list">{sessions.map((session) => {
        const lastSeen = new Date(session.last_seen_at);
        const stale = Date.now() - lastSeen.getTime() > 30 * 24 * 60 * 60 * 1000;
        const status = session.ended_at ? "Signed out" : stale ? "Not recently seen" : session.isCurrent ? "This device" : "Recently seen";
        return <article className="account-session-item" key={session.session_id}>
          <div><strong>{deviceName(session.user_agent)}</strong><span>{session.isCurrent ? "Current browser session" : "Observed sign-in session"}</span></div>
          <div className="account-session-meta"><span className={session.ended_at ? "is-ended" : session.isCurrent ? "is-current" : ""}>{status}</span><time dateTime={session.last_seen_at}>Last seen {lastSeen.toLocaleString()}</time><small>First seen {new Date(session.first_seen_at).toLocaleString()}</small></div>
        </article>;
      })}</div>}
    {error && <p className="account-message error" role="alert">{error}</p>}
  </section>;
}
