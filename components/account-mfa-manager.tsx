"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type TotpFactor = {
  id: string;
  friendly_name: string | null;
  status: string;
  created_at?: string;
};

type FactorAction = "enroll" | "remove";

export default function AccountMfaManager() {
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [aal, setAal] = useState("aal1");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [factorId, setFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [action, setAction] = useState<FactorAction>("enroll");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");

  const supabase = useMemo(() => getSupabaseBrowserClient(), []);

  const loadFactors = useCallback(async () => {
    if (!supabase) {
      setError("Account service is not configured.");
      setLoading(false);
      return;
    }
    const [{ data: factorData, error: factorError }, { data: aalData, error: aalError }] = await Promise.all([
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);
    if (factorError) throw new Error("MFA settings could not be loaded. Please refresh and try again.");
    if (aalError) throw new Error("Your authentication assurance level could not be checked.");
    setFactors((factorData?.totp || []) as TotpFactor[]);
    setAal(aalData?.currentLevel || "aal1");
  }, [supabase]);

  useEffect(() => {
    let active = true;
    void loadFactors()
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "MFA settings could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadFactors]);

  async function startChallenge(id: string, nextAction: FactorAction) {
    if (!supabase) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: id });
      if (challengeError || !data?.id) throw new Error("A verification challenge could not be started. Please try again.");
      setFactorId(id);
      setChallengeId(data.id);
      setAction(nextAction);
      setCode("");
      setMessage(nextAction === "enroll"
        ? "Scan the QR code with your authenticator app, then enter the six-digit code."
        : "Enter the current six-digit code from this authenticator to confirm removal.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "MFA challenge failed.");
    } finally {
      setBusy(false);
    }
  }

  async function beginEnrollment() {
    if (!supabase) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Indexingo authenticator",
      });
      if (enrollError || !data?.id || !data.totp?.qr_code || !data.totp?.secret) {
        throw new Error("The authenticator could not be enrolled. Please try again.");
      }
      setFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
      await startChallenge(data.id, "enroll");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "MFA enrollment failed.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !factorId || !challengeId) return;
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the six-digit code shown in your authenticator app.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId,
        code: code.trim(),
      });
      if (verifyError) throw new Error("That verification code was not accepted. Check your authenticator and try again.");

      if (action === "remove") {
        const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId });
        if (unenrollError) throw new Error("The authenticator was verified, but could not be removed. Please try again.");
        setMessage("Two-factor authentication factor removed.");
      } else {
        setMessage("Two-factor authentication is now enabled for this account.");
      }

      setFactorId("");
      setChallengeId("");
      setQrCode("");
      setSecret("");
      setCode("");
      await supabase.auth.refreshSession();
      await loadFactors();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "MFA verification failed.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="account-form account-mfa-panel">
    <div className="account-security-section-heading">
      <div><span className="account-kicker">MULTI-FACTOR AUTHENTICATION</span><h2>Authenticator app</h2></div>
      <span className={"account-security-level " + (aal === "aal2" ? "is-secure" : "")}>{aal.toUpperCase()}</span>
    </div>
    <p className="field-hint">Add a time-based one-time password (TOTP) from an authenticator app. Indexingo never receives or stores your authenticator's secret.</p>

    {loading ? <p className="field-hint">Loading authenticator settings…</p> : <>
      {factors.filter((factor) => factor.status === "verified").length > 0 ? (
        <div className="account-mfa-factor-list">
          {factors.filter((factor) => factor.status === "verified").map((factor) => <div className="account-mfa-factor" key={factor.id}>
            <div><strong>{factor.friendly_name || "Authenticator app"}</strong><span>Verified authenticator</span></div>
            <button type="button" onClick={() => void startChallenge(factor.id, "remove")} disabled={busy || Boolean(challengeId)}>Verify & remove</button>
          </div>)}
        </div>
      ) : <div className="account-mfa-empty">Two-factor authentication is not enabled yet.</div>}

      {!factorId && <button type="button" className="account-secondary-button" onClick={() => void beginEnrollment()} disabled={busy}>
        {busy ? "Preparing…" : factors.some((factor) => factor.status === "verified") ? "Add another authenticator" : "Set up authenticator"}
      </button>}

      {qrCode && <div className="account-mfa-enrollment">
        <h3>1. Scan this QR code</h3>
        <img src={qrCode} alt="TOTP setup QR code for Indexingo" width="192" height="192"/>
        <p className="field-hint">Or enter this setup key manually in your authenticator app:</p>
        <code className="account-mfa-secret">{secret}</code>
        <button type="button" className="account-secondary-button" onClick={() => void navigator.clipboard.writeText(secret).catch(() => setError("Clipboard access is unavailable. Copy the setup key manually."))}>Copy setup key</button>
      </div>}

      {factorId && challengeId && <form className="account-mfa-verify" onSubmit={verifyCode}>
        <h3>{action === "enroll" ? "2. Verify your authenticator" : "Confirm authenticator removal"}</h3>
        <label>Six-digit verification code
          <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required/>
        </label>
        <div className="account-mfa-actions">
          <button className="account-primary" type="submit" disabled={busy || code.length !== 6}>{busy ? "Verifying…" : action === "enroll" ? "Enable two-factor authentication" : "Verify and remove"}</button>
          <button className="account-secondary-button" type="button" disabled={busy} onClick={() => { setFactorId(""); setChallengeId(""); setQrCode(""); setSecret(""); setCode(""); setMessage(""); }}>Cancel</button>
        </div>
      </form>}
    </>}
    {message && <p className="account-message success" role="status">{message}</p>}
    {error && <p className="account-message error" role="alert">{error}</p>}
    <p className="field-hint">Keep your authenticator available. Supabase supports TOTP factors; if you lose access, account recovery may require support verification.</p>
  </section>;
}
