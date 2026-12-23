"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import "../account.css";

export default function AccountMfaChallengePage() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [factorId, setFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [code, setCode] = useState("");
  const [nextPath, setNextPath] = useState("/workspace");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams(window.location.search).get("next") || "/workspace";
    const safeNext = query.startsWith("/") && !query.startsWith("//") && !query.includes("\\") ? query : "/workspace";
    setNextPath(safeNext);

    async function prepareChallenge() {
      if (!supabase) throw new Error("Account service is not configured.");
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        window.location.replace("/account?next=" + encodeURIComponent(safeNext));
        return;
      }
      const { data: factorData, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw new Error("Your authenticator could not be loaded. Sign in again or contact support.");
      const verified = (factorData?.totp || []).filter((factor) => factor.status === "verified");
      if (verified.length === 0) throw new Error("No verified authenticator was found for this account. Contact Indexingo support before continuing.");
      const selected = verified[0];
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: selected.id });
      if (challengeError || !challengeData?.id) throw new Error("A verification challenge could not be started. Please refresh and try again.");
      if (active) {
        setFactorId(selected.id);
        setChallengeId(challengeData.id);
      }
    }

    void prepareChallenge().catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : "Multi-factor verification could not be started.");
    }).finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [supabase]);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !factorId || !challengeId) return;
    if (!/^\d{6}$/.test(code)) { setError("Enter the six-digit code from your authenticator app."); return; }
    setBusy(true);
    setError("");
    const { error: verifyError } = await supabase.auth.mfa.verify({ factorId, challengeId, code });
    if (verifyError) {
      setError("That verification code was not accepted. Check your authenticator and try again.");
      setBusy(false);
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session) {
      await fetch("/api/account/sessions", {
        method: "POST",
        headers: { Authorization: "Bearer " + sessionData.session.access_token },
        cache: "no-store",
      }).catch(() => null);
    }
    router.replace(nextPath);
    router.refresh();
  }

  return <main className="account-page"><div className="account-wrap">
    <section className="account-intro"><span className="account-kicker">ACCOUNT SECURITY · STEP 2 OF 2</span><h1>Verify it’s <em>you.</em></h1><p>Enter the code from your authenticator app to finish signing in.</p></section>
    <section className="account-panel">
      <form className="account-form account-mfa-verify" onSubmit={verify}>
        <h2>Authenticator verification</h2>
        {loading ? <p className="field-hint">Preparing your verification challenge…</p> : <>
          <label>Six-digit code
            <input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required autoFocus/>
          </label>
          <button className="account-primary" type="submit" disabled={busy || code.length !== 6}>{busy ? "Verifying…" : "Verify and continue"}</button>
        </>}
      </form>
      {error && <p className="account-message error" role="alert">{error}</p>}
      <p className="auth-terms">Use the authenticator app you enrolled in Account Security. Never share a verification code with anyone.</p>
      <div className="account-shortcuts"><Link href="/account/security">Manage authenticator settings ↗</Link><Link href="/account">Return to account ↗</Link></div>
    </section>
  </div></main>;
}
