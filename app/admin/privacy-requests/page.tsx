"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import "../admin.css";
import "./privacy-requests.css";

type RequestStatus = "received" | "in_review" | "completed" | "declined";
type ErasureImpact = { record_group: string; record_count: number; deletion_blocker: boolean; handling_note: string };
type PrivacyRequest = {
  id: string;
  user_id: string;
  email: string;
  request_type: string;
  details: string;
  status: RequestStatus;
  created_at: string;
  reviewed_at: string | null;
  internal_note: string | null;
};

const statusOptions: { value: Exclude<RequestStatus, "received">; label: string }[] = [
  { value: "in_review", label: "In review" },
  { value: "completed", label: "Completed" },
  { value: "declined", label: "Declined" },
];

const typeLabels: Record<string, string> = {
  access: "Access / data export",
  correction: "Data correction",
  erasure: "Erasure / account deletion",
  consent_withdrawal: "Consent withdrawal",
  grievance: "Privacy grievance",
};

export default function AdminPrivacyRequestsPage() {
  const [requests, setRequests] = useState<PrivacyRequest[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [statusChanges, setStatusChanges] = useState<Record<string, Exclude<RequestStatus, "received">>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [erasureImpacts, setErasureImpacts] = useState<Record<string, ErasureImpact[]>>({});
  const [impactBusyId, setImpactBusyId] = useState("");

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) throw new Error("Account service is not configured.");
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error("Administrator sign-in is required.");
    const access = await fetch("/api/admin/access", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
    });
    const accessResult = await access.json().catch(() => ({}));
    if (!access.ok || accessResult.isAdmin !== true) {
      throw new Error("Owner or administrator access is required.");
    }
    const { data, error: listError } = await supabase.rpc("admin_list_data_principal_requests", { p_limit: 200 });
    if (listError) throw new Error("Privacy requests could not be loaded.");
    setRequests((data || []) as PrivacyRequest[]);
  }, []);

  useEffect(() => {
    let active = true;
    void load().catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load privacy requests.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load]);

  async function updateRequest(request: PrivacyRequest) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError("Account service is not configured."); return; }
    const nextStatus = statusChanges[request.id] || (request.status === "received" ? "in_review" : request.status);
    setBusyId(request.id); setError(""); setMessage("");
    try {
      const { error: updateError } = await supabase.rpc("admin_update_data_principal_request", {
        p_request_id: request.id,
        p_status: nextStatus,
        p_internal_note: notes[request.id] || "",
      });
      if (updateError) throw new Error("The request could not be updated. Check your administrator permissions and try again.");
      await load();
      setMessage("Privacy request status updated and recorded in the platform audit log.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request could not be updated.");
    } finally {
      setBusyId("");
    }
  }

  async function checkErasureImpact(request: PrivacyRequest) {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || request.request_type !== "erasure") return;
    setImpactBusyId(request.id); setError(""); setMessage("");
    try {
      const { data, error: impactError } = await supabase.rpc("admin_data_erasure_preflight", { p_user_id: request.user_id });
      if (impactError) throw new Error("Erasure impact could not be checked. Confirm owner/admin permissions.");
      setErasureImpacts(current => ({ ...current, [request.id]: (data || []) as ErasureImpact[] }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erasure impact could not be checked.");
    } finally {
      setImpactBusyId("");
    }
  }

  return <main className="admin-page"><div className="admin-wrap">
    <section className="admin-hero">
      <span className="admin-eyebrow">INDEXINGO · DATA PROTECTION</span>
      <h1>Privacy <span>Requests</span></h1>
      <p>Review member access, correction, erasure, consent and grievance requests.</p>
    </section>
    <section className="admin-panel privacy-admin-panel">
      <div className="privacy-admin-heading"><div><span className="admin-eyebrow">OWNER / ADMIN ONLY</span><h2>Member request queue</h2></div><Link href="/admin">Back to control centre ↗</Link></div>
      {loading && <div className="admin-state">Loading privacy requests…</div>}
      {error && <div className="admin-state admin-error" role="alert">{error}</div>}
      {message && <p className="account-message success" role="status">{message}</p>}
      {!loading && requests.length === 0 && !error && <div className="admin-state">There are no privacy requests in the queue.</div>}
      <div className="privacy-admin-list">{requests.map(request => <article className="privacy-admin-item" key={request.id}>
        <div className="privacy-admin-title"><div><strong>{typeLabels[request.request_type] || request.request_type}</strong><span>{request.email}</span></div><span className={"privacy-admin-status status-" + request.status}>{request.status.replace(/_/g, " ")}</span></div>
        <p className="privacy-admin-details">{request.details || "No additional details supplied."}</p>
        {request.request_type === "erasure" && <div className="privacy-erasure-check">
          <button className="account-secondary-button" type="button" disabled={impactBusyId === request.id} onClick={() => void checkErasureImpact(request)}>{impactBusyId === request.id ? "Checking…" : "Check erasure impact"}</button>
          {erasureImpacts[request.id] && <div className="privacy-erasure-results">
            <strong>Data disposition preflight · read-only</strong>
            {erasureImpacts[request.id].map((impact, index) => <div className="privacy-erasure-row" key={request.id + "-" + index}>
              <div><b>{impact.record_group}</b><span>{impact.handling_note}</span></div>
              <div className="privacy-erasure-count"><strong>{impact.record_count}</strong><span>{impact.deletion_blocker ? "Retention blocker" : "Review"}</span></div>
            </div>)}
            <p>This check does not delete, anonymise or alter any records. Do not mark an erasure request complete until identity verification, legal retention review and the approved disposition have been completed.</p>
          </div>}
        </div>}
        <small>Submitted {new Date(request.created_at).toLocaleString()} · Request ID {request.id}</small>
        {request.internal_note && <p className="privacy-admin-existing-note"><strong>Last internal note:</strong> {request.internal_note}</p>}
        <div className="privacy-admin-controls">
          <label>Status<select value={statusChanges[request.id] || (request.status === "received" ? "in_review" : request.status)} onChange={event => setStatusChanges(current => ({ ...current, [request.id]: event.target.value as Exclude<RequestStatus, "received"> }))}>
            {statusOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select></label>
          <label>Internal processing note<textarea rows={2} maxLength={1000} value={notes[request.id] ?? request.internal_note ?? ""} onChange={event => setNotes(current => ({ ...current, [request.id]: event.target.value }))} placeholder="Do not include unnecessary personal data."/></label>
          <button className="account-primary" type="button" disabled={busyId === request.id} onClick={() => void updateRequest(request)}>{busyId === request.id ? "Saving…" : "Save review status"}</button>
        </div>
      </article>)}</div>
      <div className="admin-note">Review requests under the applicable legal and retention requirements. Do not place passwords, payment credentials or government identity numbers in internal notes. Every status change is written to the platform audit log.</div>
    </section>
  </div></main>;
}
