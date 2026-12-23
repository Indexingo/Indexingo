"use client";

import { FormEvent, useState } from "react";
import AccountMfaManager from "@/components/account-mfa-manager";
import AccountSessionHistory from "@/components/account-session-history";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { getPasswordPolicyError, getPasswordRequirements, getPasswordStrength, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/auth/password-policy";
import "../account.css";

export default function AccountSecurityPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setMessage("");
    const passwordPolicyError = getPasswordPolicyError(password);
    if (passwordPolicyError) { setError(passwordPolicyError); return; }
    if (password !== confirm) { setError("The passwords do not match."); return; }
    const client = getSupabaseBrowserClient();
    if (!client) { setError("Account service is not configured."); return; }
    setBusy(true);
    const { error: updateError } = await client.auth.updateUser({ password });
    if (updateError) {
      setError("Your password could not be updated. Please try again.");
    } else {
      setPassword("");
      setConfirm("");
      const { data: { session } } = await client.auth.getSession();
      if (session) {
        await fetch("/api/account/sessions", {
          method: "DELETE",
          headers: { Authorization: "Bearer " + session.access_token },
          cache: "no-store",
        }).catch(() => null);
      }
      const { error: revokeError } = await client.auth.signOut({ scope: "global" });
      if (revokeError) {
        setMessage("Password updated, but Supabase could not confirm global sign-out. Please use “Sign out of all sessions” and sign in again.");
      } else {
        router.replace("/account?notice=password_updated_signin_again");
        router.refresh();
      }
    }
    setBusy(false);
  }

  async function signOutEverywhere() {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    setBusy(true);
    const { data: { session } } = await client.auth.getSession();
    if (session) {
      await fetch("/api/account/sessions", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      }).catch(() => null);
    }
    const { error: signOutError } = await client.auth.signOut({ scope: "global" });
    setBusy(false);
    if (signOutError) { setError(signOutError.message); return; }
    router.replace("/account");
    router.refresh();
  }

  return <main className="account-page"><div className="account-wrap">
    <section className="account-intro"><span className="account-kicker">ACCOUNT SECURITY</span><h1>Protect your <em>account.</em></h1><p>Update your password and manage active sign-in sessions.</p></section>
    <section className="account-panel"><form className="account-form" onSubmit={updatePassword}>
      <h2>Change password</h2>
      <label>New password<div className="account-password-field"><input type={showPassword ? "text" : "password"} autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" className="password-visibility-toggle" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>}</button></div></label>
      <label>Confirm new password<div className="account-password-field"><input type={showConfirm ? "text" : "password"} autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} value={confirm} onChange={e=>setConfirm(e.target.value)} required/><button type="button" className="password-visibility-toggle" onClick={()=>setShowConfirm(value=>!value)} aria-label={showConfirm ? "Hide password" : "Show password"}>{showConfirm ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>}</button></div></label>
      <div className="account-password-strength" aria-live="polite"><div><span>Password strength</span><strong>{getPasswordStrength(password).label}</strong></div><div className="account-password-strength-track" aria-hidden="true">{[1,2,3,4,5].map(level=><span key={level} className={getPasswordStrength(password).score>=level?"is-filled":""}/>)}</div><ul>{getPasswordRequirements(password).map(requirement=><li key={requirement.label} className={requirement.passed?"is-passed":""}>{requirement.passed?"✓":"○"} {requirement.label}</li>)}</ul></div>
      <button className="account-primary" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
    </form>
    {message && <p className="account-message success" role="status">{message}</p>}
    {error && <p className="account-message error" role="alert">{error}</p>}
    <AccountMfaManager />
    <AccountSessionHistory />
    <div className="account-shortcuts"><button type="button" onClick={signOutEverywhere} disabled={busy}>Sign out of all sessions</button><Link href="/account">Back to profile ↗</Link></div>
    </section>
  </div></main>;
}
