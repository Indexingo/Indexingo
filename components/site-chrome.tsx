"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/components/theme-provider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const greeting = encodeURIComponent("Hello Rishabh, I found Indexingo and would like to discuss a digital project.");

const navigation = [
  { href: "/", label: "Home" },
  { href: "/directory", label: "Backlink Directory" },
  { href: "/about", label: "About" },
  { href: "/blog", label: "Blog" },
  { href: "/services", label: "Services" },
];

export function SiteHeader() {
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const authTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const authPromptAttemptedRef = useRef(false);
  const authDialogRef = useRef<HTMLElement | null>(null);
  const authCloseRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) { setAuthChecked(true); return; }
    const verifyAdmin = async (token?: string) => {
      if (!token) { setIsAdmin(false); return; }
      try {
        const response = await fetch("/api/admin/access", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
        const result = await response.json().catch(() => ({}));
        setIsAdmin(Boolean(response.ok && result.isAdmin));
      } catch { setIsAdmin(false); }
    };
    const loadAvatar = async (userId?: string) => {
      if (!userId) { setAvatarUrl(null); return; }
      const { data } = await client.from("profiles").select("avatar_url").eq("id", userId).maybeSingle();
      setAvatarUrl(data?.avatar_url || null);
    };
    void client.auth.getSession().then(({ data }) => {
      setAccountEmail(data.session?.user.email || null);
      setAuthChecked(true);
      void verifyAdmin(data.session?.access_token);
      void loadAvatar(data.session?.user.id);
    }).catch(() => setAuthChecked(true));
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      setAccountEmail(session?.user.email || null);
      setAuthChecked(true);
      void verifyAdmin(session?.access_token);
      void loadAvatar(session?.user.id);
    });
    const refreshProfile = () => { void client.auth.getUser().then(({ data }) => loadAvatar(data.user?.id)); };
    window.addEventListener("indexingo-profile-updated", refreshProfile);
    return () => {
      listener.subscription.unsubscribe();
      window.removeEventListener("indexingo-profile-updated", refreshProfile);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setServicesOpen(false);
    setAuthPromptOpen(false);
  }, [pathname]);

  useEffect(() => {
    const isAuthOrAdminPage =
      pathname === "/account" ||
      pathname.startsWith("/account/") ||
      pathname === "/forgot-password" ||
      pathname.startsWith("/admin") ||
      pathname.startsWith("/auth");

    if (!authChecked || accountEmail || isAuthOrAdminPage || authPromptOpen || authPromptAttemptedRef.current) return;

    try {
      if (window.sessionStorage.getItem("indexingo-signup-popup-seen-v1") === "1") {
        authPromptAttemptedRef.current = true;
        return;
      }
    } catch {
      // The in-memory ref below prevents repeated openings when storage is unavailable.
    }

    const timer = window.setTimeout(() => {
      if (authPromptAttemptedRef.current) return;
      authPromptAttemptedRef.current = true;
      try {
        window.sessionStorage.setItem("indexingo-signup-popup-seen-v1", "1");
      } catch {
        // The in-memory ref still remembers that the visitor has seen the popup.
      }
      setAuthPromptOpen(true);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [authChecked, accountEmail, pathname, authPromptOpen]);

  useEffect(() => {
    if (!authPromptOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let focusFrame = 0;
    focusFrame = window.requestAnimationFrame(() => authCloseRef.current?.focus());

    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setAuthPromptOpen(false);
        return;
      }
      if (event.key !== "Tab" || !authDialogRef.current) return;
      const items = Array.from(authDialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter((item) => item.offsetParent !== null);
      if (!items.length) {
        event.preventDefault();
        authDialogRef.current.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleDialogKeys);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleDialogKeys);
      authTriggerRef.current?.focus();
    };
  }, [authPromptOpen]);

  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setServicesOpen(false);
        setMenuOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setServicesOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <>
    <div className="site-header-host">
    <header ref={headerRef} className="site-chrome-header glass-panel site-unified-header">
      <div className="site-header-top">
        <Link className="site-brand" href="/" aria-label="Indexingo home" onClick={() => setMenuOpen(false)}>
          <img src="/indexingo-brand-logo.png?v=1" alt="Indexingo logo" width="48" height="48" />
          <span><strong>indexingo</strong><small>URL INDEXING &amp; SEO TOOLKIT</small></span>
        </Link>
        <div className="site-header-actions">
          <button className="site-theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`} title={`Switch to ${theme === "light" ? "dark" : "light"} mode`} aria-pressed={theme === "dark"}>
            {theme === "light" ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 15.2A8.5 8.5 0 0 1 8.8 3.8 8.6 8.6 0 1 0 20.2 15.2Z"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>}
          </button>
          {accountEmail ? <details className={`site-account-menu${isAdmin ? " is-admin" : ""}`}><summary className="site-login-link" title={accountEmail} aria-label="Open account menu">{isAdmin ? <span className="site-profile-crest"><img className="site-profile-crest-frame" src="/admin-profile-frame.webp" alt="" /><span className="site-profile-crest-center">{avatarUrl ? <img className="site-profile-avatar" src={avatarUrl} alt="" onError={event=>{event.currentTarget.style.display="none";}}/> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>}</span></span> : <span className="site-profile-plain">{avatarUrl ? <img className="site-profile-avatar-plain" src={avatarUrl} alt="" onError={event=>{event.currentTarget.style.display="none";}}/> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg>}</span>}</summary><div className="site-account-dropdown"><small>{accountEmail}</small>{isAdmin && <Link className="admin-dashboard-menu-link" href="/admin">Admin Dashboard</Link>}<Link href="/account">Profile &amp; settings</Link><Link href="/account/security">Security &amp; password</Link><Link href="/workspace">SEO workspace</Link><button type="button" onClick={async () => { const client = getSupabaseBrowserClient(); if (client) { const { error } = await client.auth.signOut({ scope: "global" }); if (error) return; } setAccountEmail(null); window.location.assign("/"); }}>Sign out</button></div></details> : <Link ref={authTriggerRef} className="site-login-link" href="/account" aria-label="Login to Indexingo" title="Login to Indexingo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/></svg></Link>}
          <Link className="header-cta" href="/workspace">Open toolkit <span aria-hidden="true">↗</span></Link>
          <button
            className={`site-menu-toggle${menuOpen ? " is-open" : ""}`}
            type="button"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="indexingo-primary-navigation"
            onClick={() => { setMenuOpen((open) => !open); setServicesOpen(false); }}
          >
            <span /><span /><span />
          </button>
        </div>
      </div>
      <nav id="indexingo-primary-navigation" className={`site-nav site-complete-nav${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
        {navigation.map((item) => {
          if (item.href === "/services") return <div key="services-dropdown" className={`site-nav-dropdown${servicesOpen ? " is-open" : ""}`}>
          <button type="button" className="site-nav-dropdown-trigger" aria-expanded={servicesOpen} aria-controls="indexingo-services-menu" onClick={() => setServicesOpen((open) => !open)}>
            <span className="site-dropdown-bolt" aria-hidden="true">⚡</span> Services <span className="site-dropdown-chevron" aria-hidden="true"></span>
          </button>
          <div id="indexingo-services-menu" className="site-nav-dropdown-menu">
            <div className="site-nav-dropdown-group">
              <span className="site-nav-dropdown-heading">Services &amp; SEO Tools</span>
              <Link href="/services" onClick={() => {setMenuOpen(false);setServicesOpen(false);}}>All Services</Link>
              <Link href="/#workspace" onClick={() => {setMenuOpen(false);setServicesOpen(false);}}>Single URL Audit</Link>
              <Link href="/workspace" onClick={() => {setMenuOpen(false);setServicesOpen(false);}}>Bulk URL Audit &amp; GSC</Link>
              <Link href="/indexnow" onClick={() => {setMenuOpen(false);setServicesOpen(false);}}>IndexNow URL Submission</Link>
              <Link href="/backlinks" onClick={() => {setMenuOpen(false);setServicesOpen(false);}}>Backlink Monitor</Link>
              <Link href="/directory" onClick={() => {setMenuOpen(false);setServicesOpen(false);}}>Backlink Directory</Link>
              <Link href="/integrations" onClick={() => {setMenuOpen(false);setServicesOpen(false);}}>Integrations</Link>
            </div>
          </div>
        </div>;
          const active = item.href === "/" ? pathname === "/" : item.href.startsWith("/#") ? false : pathname === item.href || pathname.startsWith(item.href + "/");
          return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} onClick={() => { setMenuOpen(false); setServicesOpen(false); }}>{item.label}</Link>;
        })}
      </nav>
    </header>
    </div>
    {authPromptOpen && (
      <div
        className="auth-entry-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAuthPromptOpen(false);
        }}
      >
        <section
          ref={authDialogRef}
          className="auth-entry-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-entry-title"
          aria-describedby="auth-entry-description"
          tabIndex={-1}
        >
          <button
            ref={authCloseRef}
            className="auth-entry-close"
            type="button"
            aria-label="Close sign-in options"
            onClick={() => setAuthPromptOpen(false)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
          <div className="auth-entry-brand">
            <img src="/indexingo-brand-logo.png?v=1" alt="Indexingo logo" width="46" height="46" />
            <span><strong>indexingo</strong><small>URL INDEXING &amp; SEO TOOLKIT</small></span>
          </div>
          <span className="auth-entry-eyebrow">WELCOME TO INDEXINGO</span>
          <h2 id="auth-entry-title">Your SEO workspace starts here.</h2>
          <p id="auth-entry-description">
            Create an account to set up your workspace, or sign in to continue where you left off.
          </p>
          <div className="auth-entry-actions">
            <Link
              className="auth-entry-signup"
              href="/account?mode=signup"
              onClick={() => setAuthPromptOpen(false)}
            >
              <span><strong>Create your account</strong><small>Get started with Indexingo</small></span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
            </Link>
            <Link
              className="auth-entry-signin"
              href="/account?mode=signin"
              onClick={() => setAuthPromptOpen(false)}
            >
              <span><strong>Already have an account?</strong><small>Sign in to your workspace</small></span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
            </Link>
          </div>
          <p className="auth-entry-legal">
            By continuing, you agree to our <Link href="/terms" onClick={() => setAuthPromptOpen(false)}>Terms of Use</Link> and acknowledge our <Link href="/privacy" onClick={() => setAuthPromptOpen(false)}>Privacy Policy</Link>.
          </p>
        </section>
      </div>
    )}
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer site-unified-footer">
      <div className="footer-main">
        <div className="footer-intro">
          <Link className="site-brand footer-logo" href="/">
            <img src="/indexingo-brand-logo.png?v=1" alt="Indexingo logo" width="48" height="48" />
            <span><strong>indexingo</strong><small>URL INDEXING &amp; SEO TOOLKIT</small></span>
          </Link>
          <p>Practical URL audits, indexing guidance and Search Console workflows — designed to make technical SEO easier to understand.</p>
          <strong className="business-name">Rishabh Web &amp; Digital Operations</strong>
        </div>
        <div className="footer-col">
          <h3>Website &amp; Tools</h3>
          <Link href="/">Home</Link><Link href="/workspace">Bulk URL Audit &amp; GSC</Link><Link href="/indexnow">IndexNow URL Submission</Link><Link href="/backlinks">Backlink Monitor</Link><Link href="/directory">Public Backlink Listings</Link><Link href="/#workspace">Single URL Audit</Link><Link href="/integrations">Integrations</Link><Link href="/indexing-guide">Indexing Guide</Link><Link href="/site-map">Complete Website Directory</Link><Link href="/blog">Blog &amp; SEO Resources</Link><Link href="/account">My Account / Sign in</Link>
        </div>
        <div className="footer-col">
          <h3>Pages &amp; Information</h3>
          <Link href="/about">About</Link><Link href="/blog">Blog &amp; SEO Resources</Link><Link href="/services">Services</Link><Link href="/faq">Frequently Asked Questions</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Use</Link><button className="footer-privacy-settings" type="button" onClick={() => window.dispatchEvent(new Event("indexingo-open-privacy-settings"))}>Privacy Settings</button><a href="/sitemap.xml">XML Sitemap ↗</a><a href="/robots.txt">Robots.txt ↗</a>
        </div>
        <div className="footer-col footer-contact">
          <h3>Contact &amp; Support</h3>
          <a href="mailto:indexingosupport@gmail.com">✉ indexingosupport@gmail.com</a>
          <a href="tel:+917311170851">☎ +91 73111 70851</a>
          <a href="tel:+917311176537">☎ +91 73111 76537</a>
          <a className="whatsapp-link" href={`https://wa.me/917311170851?text=${greeting}`} target="_blank" rel="noreferrer">WhatsApp · 70851 ↗</a>
          <a className="whatsapp-link" href={`https://wa.me/917311176537?text=${greeting}`} target="_blank" rel="noreferrer">WhatsApp · 76537 ↗</a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Indexingo. All rights reserved.</span>
        <span>Operated by Rishabh Web &amp; Digital Operations</span>
        <span>Built for clearer search visibility</span>
      </div>
    </footer>
  );
}
