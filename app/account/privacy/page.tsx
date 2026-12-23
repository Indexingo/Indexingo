"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import "../account.css";

type RequestType = "access" | "correction" | "erasure" | "consent_withdrawal" | "grievance";
type PrivacyRequest = {
  id: string;
  request_type: RequestType;
  details: string;
  status: "received" | "in_review" | "completed" | "declined";
  created_at: string;
};

const requestLabels: Record<RequestType, string> = {
  access: "Access or export a copy of my personal data",
  correction: "Correct or update my personal data",
  erasure: "Request erasure / account deletion",
  consent_withdrawal: "Withdraw a consent",
  grievance: "Raise a privacy grievance",
};

const statusLabels: Record<PrivacyRequest["status"], string> = {
  received: "Received",
  in_review: "In review",
  completed: "Completed",
  declined: "Unable to fulfil",
};

export default function AccountPrivacyPage() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [requestType, setRequestType] = useState<RequestType>("access");
  const [details, setDetails] = useState("");
  const [requests, setRequests] = useState<PrivacyRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadRequests(activeClient = supabase) {
    if (!activeClient) return;
    const { data, error: loadError } = await activeClient
      .from("data_principal_requests")
      .select("id,request_type,details,status,created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (loadError) throw new Error("Your privacy requests could not be loaded. Please try again later.");
    setRequests((data || []) as PrivacyRequest[]);
  }

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        if (active) { setError("Account service is not configured."); setLoading(false); }
        return;
      }
      const { data, error: authError } = await supabase.auth.getUser();
      if (!active) return;
      if (authError || !data.user) {
        window.location.replace("/account?next=%2Faccount%2Fprivacy");
        return;
      }
      setUserId(data.user.id);
      setEmail(data.user.email || "");
      try {
        await loadRequests(supabase);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Privacy requests could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [supabase]);

  async function exportMyData() {
    if (!supabase) { setError("Account service is not configured."); return; }
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Sign in again before exporting your personal data.");
      const response = await fetch("/api/account/data-export", {
        headers: { Authorization: "Bearer " + accessToken },
        cache: "no-store",
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Your data export could not be created.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = "indexingo-personal-data-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setMessage("Your personal data export has been generated and downloaded.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your data export could not be created.");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !userId) return;
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const cleanDetails = details.trim();
      if (cleanDetails.length > 2000) throw new Error("Please keep the request details within 2,000 characters.");
      const { error: insertError } = await supabase.from("data_principal_requests").insert({
        user_id: userId,
        request_type: requestType,
        details: cleanDetails,
      });
      if (insertError) throw new Error("Your request could not be submitted. Please retry or contact privacy support.");
      setDetails("");
      await loadRequests(supabase);
      setMessage("Your privacy request has been recorded. The privacy team will review it.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your privacy request could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  return <main className="account-page"><div className="account-wrap">
    <section className="account-intro">
      <span className="account-kicker">INDEXINGO · PRIVACY CENTRE</span>
      <h1>Your data.<br/><em>Your choices.</em></h1>
      <p>Review privacy options and send a request about personal information linked to your Indexingo account.</p>
    </section>
    <section className="account-panel">
      <div className="profile-heading">
        <div><span className="account-kicker">SIGNED-IN ACCOUNT</span><h2>Privacy requests</h2><p>{email}</p></div>
        <Link className="account-logout" href="/account">Back to account ↗</Link>
      </div>
      <div className="auth-note">
        You can request access to your data, corrections, erasure, consent withdrawal or raise a grievance. Requests are reviewed against applicable legal retention obligations. Submitting an erasure request does not instantly delete the account or records.
      </div>
      <form className="account-form profile-form" onSubmit={submitRequest}>
        <label>What would you like to request?
          <select value={requestType} onChange={event => setRequestType(event.target.value as RequestType)} required>
            {Object.entries(requestLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Additional details <span className="field-hint">Optional · Maximum 2,000 characters. Do not include passwords, payment credentials or government identity numbers.</span>
          <textarea value={details} onChange={event => setDetails(event.target.value)} maxLength={2000} rows={5} placeholder="Describe the data or action you are requesting."/>
        </label>
        <button className="account-primary" disabled={submitting || loading || !userId}>{submitting ? "Submitting request…" : "Submit privacy request"}</button>
      </form>
      {message && <p className="account-message success" role="status">{message}</p>}
      {error && <p className="account-message error" role="alert">{error}</p>}
      <div className="account-shortcuts">
        <button type="button" onClick={() => void exportMyData()} disabled={submitting || loading}>Download my personal data ↧</button>
        <button type="button" onClick={() => window.dispatchEvent(new Event("indexingo-open-privacy-settings"))}>Manage optional analytics preferences ↗</button>
        <a href="mailto:indexingosupport@gmail.com?subject=Indexingo%20privacy%20request">Contact privacy support ↗</a>
        <Link href="/privacy">Read the Privacy Policy ↗</Link>
      </div>
      <div className="account-form">
        <h2>Request history</h2>
        {loading ? <p className="field-hint">Loading your requests…</p> : requests.length === 0 ? <p className="field-hint">You have not submitted a privacy request yet.</p> :
          <div className="privacy-request-list">{requests.map(request => <article className="privacy-request-item" key={request.id}>
            <div><strong>{requestLabels[request.request_type]}</strong><span>{new Date(request.created_at).toLocaleString()}</span></div>
            <span className="privacy-request-status">{statusLabels[request.status]}</span>
            {request.details && <p>{request.details}</p>}
          </article>)}</div>}
      </div>
      <p className="auth-terms">Privacy contact: <a href="mailto:indexingosupport@gmail.com">indexingosupport@gmail.com</a>. The applicable response, verification and erasure requirements depend on the request and governing law.</p>
    </section>
  </div></main>;
}
