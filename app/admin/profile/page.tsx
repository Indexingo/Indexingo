"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import "../admin.css";

type ViewState = "checking" | "ready" | "denied" | "signed-out" | "error";

export default function AdminProfilePage() {
  const router = useRouter();
  const [state, setState] = useState<ViewState>("checking");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        if (active) { setState("error"); setMessage("Account service is not configured."); }
        return;
      }
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session?.access_token) { if (active) setState("signed-out"); return; }
      const response = await fetch("/api/admin/access", {
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.isAdmin) {
        if (active) { setState("denied"); setMessage(result.error || "Administrator access is not authorized."); }
        return;
      }
      if (active) {
        setEmail(session.user.email || "");
        setName(String(session.user.user_metadata?.full_name || session.user.email || "Administrator"));
        setState("ready");
      }
    };
    void verify().catch(() => {
      if (active) { setState("error"); setMessage("Could not verify administrator access."); }
    });
    return () => { active = false; };
  }, []);

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    if (supabase) await supabase.auth.signOut({ scope: "global" });
    router.replace("/admin/login");
    router.refresh();
  }

  return <main className="admin-page"><div className="admin-wrap">
    <section className="admin-hero"><span className="admin-eyebrow">INDEXINGO · ADMIN PROFILE</span><h1>Administrator <span>Profile</span></h1><p>Your separate administrator account and secure session.</p></section>
    <section className="admin-panel">
      {state === "checking" && <div className="admin-state">Verifying administrator session…</div>}
      {state === "signed-out" && <div className="admin-state"><h2>Sign-in required</h2><Link className="admin-profile-button" href="/admin/login">Admin login →</Link></div>}
      {state === "denied" && <div className="admin-state admin-error"><h2>Access denied</h2><p>{message}</p><Link href="/account">Open member account ↗</Link></div>}
      {state === "error" && <div className="admin-state admin-error"><h2>Unable to verify</h2><p>{message}</p></div>}
      {state === "ready" && <>
        <span className="admin-eyebrow">AUTHORIZED ADMINISTRATOR</span>
        <h2>{name}</h2><p>{email}</p>
        <div className="admin-grid">
          <Link className="admin-tile" href="/admin"><b>Admin Dashboard ↗</b><span>Return to the administrator control center.</span></Link>
          <Link className="admin-tile" href="/account"><b>Member Profile ↗</b><span>Manage your shared name, website and profile image.</span></Link>
        </div>
        <div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:22}}>
          <button className="admin-profile-button" onClick={signOut}>Sign out of Indexingo ↗</button>
          <Link className="admin-profile-button" href="/admin">Back to dashboard</Link>
        </div>
      </>}
    </section>
  </div></main>;
}
