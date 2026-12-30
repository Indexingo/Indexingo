"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { getPasswordPolicyError, getPasswordRequirements, getPasswordStrength, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/lib/auth/password-policy";
import "./account.css";

type Profile = { full_name: string; username: string | null; website: string | null; avatar_url: string | null; is_public: boolean };
type Mode = "signin" | "signup" | "forgot";
const reservedUsernames = new Set(["api","account","admin","about","backlinks","backlink-listings","backlink-submit","contact","faq","public-links","indexing-guide","indexnow","integrations","privacy","robots","services","site-map","terms","u","workspace","login","signup","settings","help","support","search","create","dashboard","profile","root","administrator","auth","sitemap","icon","opengraph-image","error","not-found","global-error","layout","page"]);

function getSignupAuthErrorMessage(
  authError: { code?: string; status?: number; message?: string },
  action: "signup" | "resend" = "signup",
) {
  const code = String(authError.code || "").toLowerCase();
  const message = String(authError.message || "").toLowerCase();

  if (authError.status === 429 || code === "over_email_send_rate_limit" || /rate limit|too many requests/.test(message)) {
    return "Too many verification emails have been requested. Please wait a moment before trying again.";
  }

  if (code === "signup_disabled") {
    return "New account registration is temporarily unavailable. Please try again later.";
  }

  if (
    (authError.status ?? 0) >= 500 ||
    code === "unexpected_failure" ||
    /error sending confirmation email|smtp/.test(message)
  ) {
    return "We couldn't send the verification email because the email service is temporarily unavailable. This does not mean your email is already registered. Please try again later or contact Indexingo support.";
  }

  if (code === "user_already_exists" || code === "email_exists" || /already registered|already exists/.test(message)) {
    return "We couldn't complete signup for this email. Check the address, or try signing in or using password reset if you have used it before.";
  }

  return action === "resend"
    ? "We couldn't send a new verification code. Please try again. If the problem continues, contact Indexingo support."
    : "We couldn't complete account creation. Please check your details and try again. If the problem continues, contact Indexingo support.";
}

export default function AccountPage() {
  const router = useRouter();
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [mode, setMode] = useState<Mode>("signin");
  const [user, setUser] = useState<{ id: string; email?: string } | null>(null);
  const [profile, setProfile] = useState<Profile>({ full_name: "", username: null, website: "", avatar_url: "", is_public: false });
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameManuallyEdited, setUsernameManuallyEdited] = useState(false);
  const [usernameSuggestions, setUsernameSuggestions] = useState<string[]>([]);
  const [usernameStatus, setUsernameStatus] = useState("");
  const [email, setEmail] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [profileLinkCopied, setProfileLinkCopied] = useState(false);
  const [error, setError] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    const load = async () => {
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      const current = data.session?.user;
      if (current) {
        setUser({ id: current.id, email: current.email });
        if (data.session?.access_token) {
          fetch("/api/admin/access", { headers: { Authorization: "Bearer " + data.session.access_token }, cache: "no-store" })
            .then(async (response) => {
              const result = await response.json().catch(() => ({}));
              if (alive) setIsAdmin(Boolean(response.ok && result.isAdmin));
            })
            .catch(() => { if (alive) setIsAdmin(false); });
        }
        if (!email && current.email) setEmail(current.email);
        const { data: row } = await supabase.from("profiles").select("full_name,username,website,avatar_url,is_public").eq("id", current.id).maybeSingle();
        if (alive && row) setProfile({ full_name: row.full_name || "", username: row.username || null, website: row.website || "", avatar_url: row.avatar_url || "", is_public: Boolean(row.is_public) });
        else if (alive) setProfile({ full_name: String(current.user_metadata?.full_name || ""), username: String(current.user_metadata?.username || "") || null, website: "", avatar_url: "", is_public: false });
      }
    };
    void load();
    const { data: listener } = supabase.auth.onAuthStateChange((event: AuthChangeEvent, session: Session | null) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      if (!alive) return;
      setUser(session?.user ? { id: session.user.id, email: session.user.email } : null);
      if (!session?.user) setProfile({ full_name: "", username: null, website: "", avatar_url: "", is_public: false });
    });
    const params = new URLSearchParams(window.location.search);
    const requestedMode = params.get("mode");
    if (requestedMode === "signin" || requestedMode === "signup" || requestedMode === "forgot") setMode(requestedMode);
    if (params.get("recovery") === "1") setRecovery(true);
    if (params.get("verified") === "1") setNotice("Email verified. You can now sign in.");
    if (params.get("notice") === "password_updated_signin_again") { setMode("signin"); setNotice("Password updated. Please sign in again; other refresh-token sessions were revoked."); }
    if (params.get("verification") === "pending") { setVerificationPending(true); setEmailOtp(""); setNotice("Enter the email address you used to sign up, then request a verification code."); }
    if (params.has("authError")) setError("The sign-in link could not be completed. Please try again.");
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [supabase]);

  useEffect(() => {
    if (mode !== "signup" || usernameManuallyEdited || !supabase) return;
    let active = true;
    const base = name.trim().toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9_]/g, "").replace(/_+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30);
    setUsernameSuggestions([]);
    if (base.length < 3 || reservedUsernames.has(base)) {
      setUsername(base);
      setUsernameStatus(base.length < 3 ? "Enter at least 3 letters or numbers to create a username." : "This username is reserved. A different name is needed.");
      return () => { active = false; };
    }
    setUsername(base);
    setUsernameStatus("Checking username availability…");
    void (async () => {
      const { data: baseAvailable, error: baseError } = await supabase.rpc("is_indexingo_username_available", { p_username: base });
      if (!active) return;
      if (baseError) { setUsernameStatus("Could not check availability yet. It will be verified when you create your account."); return; }
      if (baseAvailable === true) {
        setUsername(base);
        setUsernameStatus("Username is available.");
        return;
      }
      const suffixes = ["0", "01", "00", ...Array.from({ length: 40 }, (_, index) => String(index + 2))];
      const available: string[] = [];
      for (const suffix of suffixes) {
        const candidate = base.slice(0, 30 - suffix.length) + suffix;
        if (candidate.length < 3 || reservedUsernames.has(candidate)) continue;
        const { data, error: checkError } = await supabase.rpc("is_indexingo_username_available", { p_username: candidate });
        if (!active) return;
        if (!checkError && data === true) {
          available.push(candidate);
          if (available.length === 3) break;
        }
      }
      if (!active) return;
      setUsernameSuggestions(available);
      if (available.length) {
        setUsername(available[0]);
        setUsernameStatus("That username is taken. We selected the first available suggestion; you can choose another below.");
      } else {
        setUsername("");
        setUsernameStatus("No available username suggestion was found. Please edit your name or try another username.");
      }
    })();
    return () => { active = false; };
  }, [mode, name, supabase, usernameManuallyEdited]);

  useEffect(() => {
    if (!supabase || !user) { setIsAdmin(false); return; }
    let active = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) { if (active) setIsAdmin(false); return; }
      const response = await fetch("/api/admin/access", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
      const result = await response.json().catch(() => ({}));
      if (active) setIsAdmin(Boolean(response.ok && result.isAdmin));
    }).catch(() => { if (active) setIsAdmin(false); });
    return () => { active = false; };
  }, [supabase, user?.id]);

  async function ensureProfile(userId: string, fullName: string, desiredUsername?: string) {
    if (!supabase) return;
    const { data: existing } = await supabase.from("profiles").select("id,full_name,username,website,avatar_url,is_public").eq("id", userId).maybeSingle();
    if (existing) {
      if (desiredUsername && !existing.username) {
        const { error: usernameError } = await supabase.from("profiles").update({ username: desiredUsername }).eq("id", userId);
        if (usernameError) throw usernameError;
      }
      setProfile({ full_name: existing.full_name || "", username: existing.username || desiredUsername || null, website: existing.website || "", avatar_url: existing.avatar_url || "", is_public: Boolean(existing.is_public) });
      return;
    }
    const { data, error: profileError } = await supabase.from("profiles").insert({ id: userId, full_name: fullName || "Indexingo user", username: desiredUsername || null }).select("full_name,username,website,avatar_url,is_public").single();
    if (profileError) throw profileError;
    setProfile({ full_name: data.full_name || "", username: data.username || desiredUsername || null, website: data.website || "", avatar_url: data.avatar_url || "", is_public: Boolean(data.is_public) });
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) { setError("Account service is not configured. Please contact the site administrator."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signup") {
        const passwordError = getPasswordPolicyError(password);
        if (passwordError) throw new Error(passwordError);
        if (password !== confirmPassword) throw new Error("Your passwords do not match.");
        if (!termsAccepted) throw new Error("Please accept the Terms of Use and acknowledge the Privacy Policy to create an account.");
        const cleanUsername = username.trim().toLowerCase();
        if (!/^[a-z0-9][a-z0-9_]{2,29}$/.test(cleanUsername)) throw new Error("Username must be 3–30 characters, start with a letter or number, and use only letters, numbers or underscores.");
        if (reservedUsernames.has(cleanUsername)) throw new Error("This username is reserved. Please choose another username.");
        const { data: usernameAvailable, error: availabilityError } = await supabase.rpc("is_indexingo_username_available", { p_username: cleanUsername });
        if (availabilityError) throw new Error("Could not verify username availability. Please try again.");
        if (usernameAvailable !== true) throw new Error("Username is unavailable or reserved. Please choose another username.");
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim(), username: cleanUsername, terms_accepted: true, terms_version: "2026-12-08", privacy_notice_version: "2026-12-08" }, emailRedirectTo: window.location.origin + "/auth/callback?next=" + encodeURIComponent("/account?verified=1") } });
        if (authError) throw new Error(getSignupAuthErrorMessage(authError));
        if (!data.user) throw new Error("We could not complete account creation. Please check your details and try again.");
        if (data.session) {
          await supabase.auth.signOut({ scope: "local" });
          throw new Error("Email verification is not enforced by the Supabase project yet. Enable Confirm email in Supabase Authentication settings before allowing new registrations.");
        }
        setEmailOtp("");
        setVerificationPending(true);
        setNotice("We sent a 6-digit verification code to your email. Enter it below to finish creating your account.");
        setConfirmPassword("");
        setTermsAccepted(false);
      } else if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + "/auth/callback?next=" + encodeURIComponent("/account?recovery=1") });
        if (resetError) throw resetError;
        setNotice("If an account exists for this email, a password reset link has been sent.");
      } else {
        const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        if (data.session) {
          await fetch("/api/account/sessions", { method: "POST", headers: { Authorization: "Bearer " + data.session.access_token }, cache: "no-store" }).catch(() => null);
          const adminCheck = await fetch("/api/admin/access", { headers: { Authorization: "Bearer " + data.session.access_token }, cache: "no-store" });
          const adminResult = await adminCheck.json().catch(() => ({}));
          if (adminResult.isAdminEmail || (adminCheck.ok && adminResult.isAdmin)) {
            await supabase.auth.signOut({ scope: "global" });
            router.replace("/admin/login?notice=admin_login_required");
            return;
          }
        }
        if (data.user) {
          await ensureProfile(data.user.id, String(data.user.user_metadata?.full_name || ""));
          setUser({ id: data.user.id, email: data.user.email });
          setNotice("You are signed in.");
          setVerificationPending(false);
          const next = new URLSearchParams(window.location.search).get("next");
          if (next && next.startsWith("/") && !next.startsWith("//")) router.replace(next);
          else router.replace("/workspace");
        }
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Something went wrong. Please try again.";
      if (/email not confirmed|email_not_confirmed/i.test(message)) {
        setEmailOtp("");
        setVerificationPending(true);
        setNotice("Your email address is not verified. Request a new 6-digit code below.");
      }
      setError(message);
    } finally { setBusy(false); }
  }

  async function signInWithGoogle() {
    if (!supabase) { setError("Account service is not configured."); return; }
    if (!termsAccepted) { setError("Please accept the Terms of Use and acknowledge the Privacy Policy before continuing with Google."); return; }
    setGoogleBusy(true); setError(""); setNotice("");
    const next = new URLSearchParams(window.location.search).get("next");
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : "/workspace";
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/auth/callback?next=" + encodeURIComponent(safeNext) + "&terms_version=2026-12-08&privacy_notice_version=2026-12-08", scopes: "openid email profile", queryParams: { access_type: "offline", prompt: "select_account" } },
    });
    if (oauthError) { setError(oauthError.message); setGoogleBusy(false); }
  }

  async function verifySignupOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) { setError("Account service is not configured."); return; }
    const normalizedEmail = email.trim().toLowerCase();
    const token = emailOtp.trim();
    if (!normalizedEmail) { setError("Enter your email address."); return; }
    if (!/^\d{6}$/.test(token)) { setError("Enter the 6-digit code from your email."); return; }

    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        email: normalizedEmail,
        token,
        type: "email",
      });
      if (verifyError || !data.user || !data.session) {
        throw new Error("That code is invalid or expired. Request a new code and try again.");
      }

      const sessionToken = data.session.access_token;
      await fetch("/api/account/sessions", {
        method: "POST",
        headers: { Authorization: "Bearer " + sessionToken },
        cache: "no-store",
      }).catch(() => null);

      const fullName = String(data.user.user_metadata?.full_name || name.trim() || "");
      const desiredUsername = String(data.user.user_metadata?.username || username.trim().toLowerCase() || "");
      await ensureProfile(data.user.id, fullName, desiredUsername || undefined);
      setUser({ id: data.user.id, email: data.user.email });
      setVerificationPending(false);
      setEmailOtp("");
      setNotice("Email verified. Your Indexingo account is ready.");
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/workspace");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Email verification failed. Please request a new code and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function pasteSignupOtp() {
    setError("");
    setNotice("");
    try {
      if (!navigator.clipboard?.readText) throw new Error("Clipboard access is not available in this browser. Copy the code from your email and paste it into the field.");
      const clipboardText = await navigator.clipboard.readText();
      const digits = clipboardText.replace(/\D/g, "").slice(0, 6);
      if (digits.length !== 6) throw new Error("No 6-digit code was found in your clipboard. Copy the code from your email first.");
      setEmailOtp(digits);
      setNotice("Verification code pasted. Check it, then verify your email.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read the clipboard. Paste the code manually.");
    }
  }

  async function copySignupOtp() {
    setError("");
    setNotice("");
    if (!/^\d{6}$/.test(emailOtp)) {
      setError("Enter the complete 6-digit code before copying it.");
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is not available in this browser.");
      await navigator.clipboard.writeText(emailOtp);
      setNotice("Verification code copied to your clipboard.");
    } catch {
      setError("Could not copy the code. Select the 6 digits in the field and copy them manually.");
    }
  }

  async function resendVerification() {
    if (!supabase || !email.trim()) { setError("Enter your email address first."); return; }
    setBusy(true); setError(""); setNotice("");
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
    });
    if (resendError) setError(getSignupAuthErrorMessage(resendError, "resend"));
    else setNotice("A new 6-digit verification code has been sent. Check your inbox and spam folder.");
    setBusy(false);
  }

  async function uploadAvatar(file?: File) {
    if (!supabase || !user || !file) return;
    if (!file.type.startsWith("image/")) { setError("Please choose an image file."); return; }
    setUploadingAvatar(true); setError(""); setNotice("");
    try {
      const objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.src = objectUrl;
      await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("Could not read this image.")); });
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image compression is unavailable in this browser.");
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      let blob: Blob | null = null;
      for (let quality = 0.86; quality >= 0.3; quality -= 0.08) {
        blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
        if (blob && blob.size <= 50 * 1024) break;
      }
      if (!blob || blob.size > 50 * 1024) throw new Error("This image could not be compressed below 50 KB. Please choose a simpler or smaller image.");
      const path = user.id + "/" + crypto.randomUUID() + ".webp";
      const { error: uploadError } = await supabase.storage.from("indexingo-avatars").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("indexingo-avatars").getPublicUrl(path);
      const { data: savedProfile, error: profileUpdateError } = await supabase.from("profiles")
        .update({ avatar_url: data.publicUrl, updated_at: new Date().toISOString() })
        .eq("id", user.id).select("id").maybeSingle();
      if (profileUpdateError || !savedProfile) {
        await supabase.storage.from("indexingo-avatars").remove([path]);
        throw profileUpdateError || new Error("Profile record could not be updated.");
      }
      setProfile(current => ({ ...current, avatar_url: data.publicUrl + "?v=" + Date.now() }));
      window.dispatchEvent(new Event("indexingo-profile-updated"));
      setNotice("Image compressed, saved to your profile and displayed in the account menu.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Image upload failed.");
    } finally { setUploadingAvatar(false); }
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user) return;
    setSaving(true); setError(""); setNotice("");
    const { error: saveError } = await supabase.from("profiles").upsert({
      id: user.id,
      full_name: profile.full_name.trim() || "Indexingo user",
      website: profile.website?.trim() || null,
      avatar_url: profile.avatar_url?.trim() || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    if (saveError) setError(saveError.message);
    else { setNotice("Your profile has been updated."); window.dispatchEvent(new Event("indexingo-profile-updated")); }
    setSaving(false);
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(""); setNotice("");
    const passwordError = getPasswordPolicyError(newPassword);
    if (passwordError) { setError(passwordError); setBusy(false); return; }
    if (newPassword !== confirmPassword) { setError("Your passwords do not match."); setBusy(false); return; }
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    if (updateError) {
      setError("Your password could not be updated. Please request a fresh reset link and try again.");
    } else {
      setRecovery(false);
      setNewPassword("");
      setConfirmPassword("");
      const { error: revokeError } = await supabase.auth.signOut({ scope: "global" });
      if (revokeError) {
        setNotice("Password updated, but all other sessions could not be confirmed as revoked. Please sign out of all sessions and sign in again.");
      } else {
        router.replace("/account?notice=password_updated_signin_again");
        router.refresh();
      }
    }
    setBusy(false);
  }

  async function logout() {
    if (!supabase) return;
    setBusy(true);
    const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
    if (signOutError) setError(signOutError.message);
    else { setUser(null); setNotice("You have been signed out."); }
    setBusy(false);
  }

  return (
    <main className="account-page">
      <div className="account-wrap">
        
        <section className="account-intro">
          <span className="account-kicker">YOUR INDEXINGO SPACE</span>
          <h1>One account.<br/><em>Your SEO workspace.</em></h1>
          <p>Keep your profile, saved preferences and connected search tools together in one secure place.</p>
        </section>
        <section className="account-panel">
          {!supabase ? <div className="account-empty"><h2>Account setup required</h2><p>Supabase public URL and publishable key are not available in this deployment.</p></div> :
          recovery ? <form className="account-form" onSubmit={updatePassword}>
            <span className="account-kicker">SECURITY</span><h2>Choose a new password</h2>
            <label>New password<div className="account-password-field"><input type={showNewPassword ? "text" : "password"} minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/><button type="button" className="password-visibility-toggle" onClick={()=>setShowNewPassword(value=>!value)} aria-label={showNewPassword ? "Hide password" : "Show password"} title={showNewPassword ? "Hide password" : "Show password"}>{showNewPassword ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>}</button></div><span className="field-hint">At least 12 characters, including uppercase, lowercase, a number and a special symbol.</span></label>
            <label>Confirm new password<div className="account-password-field"><input type={showConfirmPassword ? "text" : "password"} minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} required/><button type="button" className="password-visibility-toggle" onClick={()=>setShowConfirmPassword(value=>!value)} aria-label={showConfirmPassword ? "Hide password" : "Show password"}>{showConfirmPassword ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>}</button></div></label>
            <button className="account-primary" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
          </form> :
          user ? <div className="profile-view">
            <div className="profile-heading"><div className="avatar-mark">{profile.avatar_url ? <img src={profile.avatar_url} alt="Profile avatar" onError={()=>setProfile(current=>({...current,avatar_url:null}))}/> : (profile.full_name || user.email || "I").slice(0,1).toUpperCase()}</div><div><span className="account-kicker">ACCOUNT ACTIVE</span><h2>{profile.full_name || "Your profile"}</h2><p>{user.email}</p>{profile.username && <p className="account-username-handle">@{profile.username} · {profile.is_public ? <Link href={"/" + profile.username}>View public profile ↗</Link> : "Profile is private"}</p>}</div><button className="account-logout" onClick={logout} disabled={busy}>Sign out ↗</button></div>
            {profile.username && <div className="profile-link-row"><div><span className="field-hint">Your Indexingo profile URL</span><Link href={"/" + profile.username}>/{profile.username} ↗</Link><small>{profile.is_public ? "Public profile is enabled." : "Your profile is private until you enable public visibility."}</small></div><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(window.location.origin + "/" + profile.username);setProfileLinkCopied(true);window.setTimeout(()=>setProfileLinkCopied(false),1800);}catch{setError("Could not copy the profile URL. Please copy it manually.");}}}>{profileLinkCopied ? "Copied ✓" : "Copy profile link"}</button></div>}
            <form className="account-form profile-form" onSubmit={saveProfile}>
              <label>Full name<input value={profile.full_name} onChange={e=>setProfile({...profile,full_name:e.target.value})} placeholder="Your name" required maxLength={80}/></label>
              <label>Email address<input value={user.email || ""} readOnly aria-readonly="true"/></label>
              <label>Website<input type="url" value={profile.website || ""} onChange={e=>setProfile({...profile,website:e.target.value})} placeholder="https://yourwebsite.com"/></label>
              <label>Profile photo <span className="field-hint">Upload JPG, PNG or WebP · automatically compressed to 50 KB or less. Image URLs cannot be entered manually.</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploadingAvatar} onChange={e=>{void uploadAvatar(e.currentTarget.files?.[0]);e.currentTarget.value="";}}/>{uploadingAvatar && <span className="field-hint">Compressing and uploading image…</span>}</label>{profile.avatar_url && <div className="profile-avatar-preview"><img src={profile.avatar_url} alt="Uploaded profile photo" width="88" height="88"/><button type="button" onClick={()=>setProfile(current=>({...current,avatar_url:null}))}>Remove photo</button></div>}
              <button className="account-primary" disabled={saving}>{saving ? "Saving profile…" : "Save profile changes"}</button>
            </form>
            <div className="account-shortcuts"><Link href="/account/profile">Complete profile ↗</Link><Link href="/account/privacy">Privacy centre & data requests ↗</Link><Link href="/workspace">Open URL audit workspace ↗</Link><Link href="/account/security">Security & password ↗</Link><Link href="/indexing-guide">Read indexing guide ↗</Link>{isAdmin && <Link href="/admin">Open Admin Dashboard ↗</Link>}</div>
          </div> :
          <div className="auth-layout">
            <div className="auth-aside"><span className="account-kicker">MEMBER ACCESS</span><h2>Make better SEO decisions with a workspace that remembers you.</h2><ul><li>Personal profile and account settings</li><li>Google Search Console workflow access</li><li>One place for your SEO tools</li></ul><div className="auth-note">Your account details are protected by Supabase authentication and row-level database access rules.</div></div>
            <div className="auth-box">
              {!verificationPending && <div className="auth-tabs"><button type="button" className={mode==="signin"?"active":""} onClick={()=>{setMode("signin");setConfirmPassword("");setTermsAccepted(false);setError("");setNotice("");}}>Sign in</button><button type="button" className={mode==="signup"?"active":""} onClick={()=>{setMode("signup");setConfirmPassword("");setTermsAccepted(false);setError("");setNotice("");}}>Create account</button></div>}
              {verificationPending ? (
                <form className="account-form email-otp-form" onSubmit={verifySignupOtp}>
                  <span className="account-kicker">EMAIL VERIFICATION</span>
                  <h2>Verify your email</h2>
                  <p className="email-otp-copy">Enter the 6-digit verification code sent to your email address to finish creating your Indexingo account.</p>
                  <label>Email address<input type="email" value={email} onChange={event=>setEmail(event.target.value)} autoComplete="email" required/></label>
                  <label>6-digit verification code<input type="text" value={emailOtp} onChange={event=>setEmailOtp(event.target.value.replace(/\D/g,"").slice(0,6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} placeholder="000000" aria-describedby="email-otp-hint" required/></label>
                  <span className="email-otp-hint" id="email-otp-hint">Use the newest code from your inbox. Never share this code with anyone.</span>
                  <div className="email-otp-tools">
                    <button type="button" className="email-otp-tool-button" onClick={pasteSignupOtp} disabled={busy}>Paste code</button>
                    <button type="button" className="email-otp-tool-button" onClick={copySignupOtp} disabled={busy || emailOtp.length !== 6}>Copy code</button>
                  </div>
                  <button className="account-primary" disabled={busy || emailOtp.length !== 6}>{busy ? "Verifying…" : "Verify email & continue"}</button>
                </form>
              ) : (
              <form className="account-form" onSubmit={submitAuth}>
                <h2>{mode==="signup"?"Create your account":mode==="forgot"?"Reset your password":"Welcome back"}</h2>
                {mode==="signup" && <label>Full name<input value={name} onChange={e=>{setName(e.target.value);setUsernameManuallyEdited(false);}} autoComplete="name" maxLength={80} required/></label>}
                {mode==="signup" && <label>Username <span className="field-hint">Auto-generated from your full name. This becomes your public profile URL: /{username || "username"}</span><input value={username} onChange={e=>{setUsernameManuallyEdited(true);setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,""));setUsernameStatus("This username will be checked when you create your account.");setUsernameSuggestions([]);}} name="public-username" autoComplete="off" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={30} placeholder="your_username" required/><span className="field-hint" aria-live="polite">{usernameStatus}</span>{usernameSuggestions.length > 0 && <div className="username-suggestions" aria-label="Available username suggestions"><span className="field-hint">Available suggestions:</span>{usernameSuggestions.map(suggestion=><button key={suggestion} type="button" className="username-suggestion" onClick={()=>{setUsername(suggestion);setUsernameManuallyEdited(true);setUsernameStatus("Selected username: "+suggestion);setUsernameSuggestions([]);}}>{suggestion}</button>)}</div>}</label>}
                <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required/></label>
                {mode!=="forgot" && <label>Password<div className="account-password-field"><input type={showPassword ? "text" : "password"} value={password} onChange={e=>setPassword(e.target.value)} minLength={mode==="signup"?PASSWORD_MIN_LENGTH:1} maxLength={PASSWORD_MAX_LENGTH} autoComplete={mode==="signup"?"new-password":"current-password"} required/><button type="button" className="password-visibility-toggle" onClick={()=>setShowPassword(value=>!value)} aria-label={showPassword ? "Hide password" : "Show password"} title={showPassword ? "Hide password" : "Show password"}>{showPassword ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>}</button></div>{mode==="signup" && <span className="field-hint">12+ characters with uppercase, lowercase, a number and a special symbol.</span>}</label>}
                {mode==="signup" && <>
                  <label>Confirm password<div className="account-password-field"><input type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} autoComplete="new-password" required/><button type="button" className="password-visibility-toggle" onClick={()=>setShowConfirmPassword(value=>!value)} aria-label={showConfirmPassword ? "Hide password" : "Show password"}>{showConfirmPassword ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>}</button></div></label>
                  <div className="account-password-strength" aria-live="polite"><div><span>Password strength</span><strong>{getPasswordStrength(password).label}</strong></div><div className="account-password-strength-track" aria-hidden="true">{[1,2,3,4,5].map(level=><span key={level} className={getPasswordStrength(password).score>=level?"is-filled":""}/>)}</div><ul>{getPasswordRequirements(password).map(requirement=><li key={requirement.label} className={requirement.passed?"is-passed":""}>{requirement.passed?"✓":"○"} {requirement.label}</li>)}</ul></div>
                </>}
                {mode !== "forgot" && <label className="account-consent-check"><input type="checkbox" checked={termsAccepted} onChange={e=>setTermsAccepted(e.target.checked)} required={mode === "signup"}/><span>I agree to the <Link href="/terms">Terms of Use</Link> and acknowledge the <Link href="/privacy">Privacy Policy</Link>. This acknowledgement is required for Google authentication and new account registration.</span></label>}
                {mode==="signin" && <button type="button" className="forgot-link" onClick={()=>{setMode("forgot");setError("");setNotice("");}}>Forgot password?</button>}
                <button className="account-primary" disabled={busy}>{busy ? "Please wait…" : mode==="signup"?"Create account":mode==="forgot"?"Send reset link":"Sign in securely"}</button>
              </form>
              )}
              {!verificationPending && mode !== "forgot" && <button type="button" className="account-google-button" onClick={signInWithGoogle} disabled={googleBusy || busy || !termsAccepted}>{googleBusy ? "Connecting to Google…" : "Continue with Google"}</button>}
              {verificationPending && <button type="button" className="back-link" onClick={resendVerification} disabled={busy}>{busy ? "Sending…" : "Resend verification code"}</button>}
              {verificationPending && <button type="button" className="back-link" onClick={()=>{setVerificationPending(false);setEmailOtp("");setError("");setNotice("");setMode("signup");}}>← Back to sign up</button>}
              {!verificationPending && mode==="forgot" && <button type="button" className="back-link" onClick={()=>setMode("signin")}>← Back to sign in</button>}
              {!verificationPending && <p className="auth-terms">By signing in, you confirm that your account is governed by our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>}<p className="auth-terms"><Link href="/admin/login">Administrator login ↗</Link></p>
            </div>
          </div>}
          {error && <p className="account-message error" role="alert">{error}</p>}
          {notice && <p className="account-message success" role="status">{notice}</p>}
        </section>
        
      </div>
    </main>
  );
}
