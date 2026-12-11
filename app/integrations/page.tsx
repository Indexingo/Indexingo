"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import "./integrations.css";

type IntegrationState = { gsc: boolean; loading: boolean; gtm: boolean; ga4: boolean; analyticsLoading: boolean };

export default function IntegrationsPage() {
  const [state, setState] = useState<IntegrationState>({ gsc: false, loading: true, gtm: false, ga4: false, analyticsLoading: true });
  const clarity = true;

  useEffect(() => {
    fetch("/api/google/status", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setState((current) => ({ ...current, gsc: Boolean(data.connected), loading: false })))
      .catch(() => setState((current) => ({ ...current, gsc: false, loading: false })));
    fetch("/api/integrations/status", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => setState((current) => ({ ...current, gtm: Boolean(data.gtm?.configured), ga4: Boolean(data.ga4?.configured), analyticsLoading: false })))
      .catch(() => setState((current) => ({ ...current, gtm: false, ga4: false, analyticsLoading: false })));
  }, []);

  const items = [
    { name: "Google Search Console", tag: "SEO data", description: "Connect the Google account that owns your Search Console property, then inspect URLs and indexing information inside your SEO workspace.", status: state.loading ? "Checking…" : state.gsc ? "Connected" : "Not connected", ready: state.gsc, action: <div className="integration-action-group">{!state.gsc && <a className="integration-action integration-action-primary" href="/api/google/connect">Connect Google account ↗</a>}<Link className="integration-action integration-action-secondary" href="/workspace">{state.gsc ? "Open SEO workspace →" : "Open SEO workspace →"}</Link></div> },
    { name: "Google Analytics 4", tag: "Audience analytics", description: "GA4 page-view tracking is configured directly or as a destination in your Google Tag Manager container. Tracking loads after analytics consent.", status: state.analyticsLoading ? "Checking…" : state.ga4 ? "Configured" : "Setup required", ready: state.ga4, action: <span className="integration-hint">{state.ga4 ? "Measurement ID detected · consent required before tracking" : "Set NEXT_PUBLIC_GA4_MEASUREMENT_ID in Vercel"}</span> },
    { name: "Google Tag Manager", tag: "Tag management", description: "Manage approved analytics and marketing tags through a GTM container. When configured, GTM takes priority over direct GA4 loading to avoid duplicate tracking.", status: state.analyticsLoading ? "Checking…" : state.gtm ? "Configured" : "Setup required", ready: state.gtm, action: <span className="integration-hint">{state.gtm ? "Container detected · consent required before tags load" : "Set NEXT_PUBLIC_GTM_ID in Vercel"}</span> },
    { name: "Microsoft Clarity", tag: "UX insights", description: "Session and interaction insights are enabled for the site through the existing Clarity project configuration.", status: clarity ? "Configured" : "Setup required", ready: clarity, action: <a className="integration-action" href="https://clarity.microsoft.com/" target="_blank" rel="noreferrer">Open Clarity ↗</a> },
  ];

  return <main className="integrations-page"><div className="integrations-wrap">
    <section className="integrations-hero"><span className="integration-kicker">CONNECTED WORKFLOWS</span><h1>Your tools.<br/><em>One clear view.</em></h1><p>Connect search data and analytics tools to make your technical SEO workflow more useful. Each connection shows its real setup status.</p><div className="integrations-hero-actions"><Link className="integration-primary" href="/workspace">Open SEO workspace →</Link><a className="integration-action integration-action-secondary" href="/api/google/connect">Connect Google Search Console ↗</a></div></section>
    <section className="integration-grid" aria-label="Available integrations">
      {items.map((item) => <article className="integration-card" key={item.name}>
        <div className="integration-card-top"><span className="integration-tag">{item.tag}</span><span className={item.ready ? "integration-status ready" : "integration-status"}><i/> {item.status}</span></div>
        <h2>{item.name}</h2><p>{item.description}</p><div className="integration-card-bottom">{item.action}</div>
      </article>)}
    </section>
    <aside className="integration-callout"><div><span className="integration-kicker">RECOMMENDED SETUP</span><h2>Start with Search Console, then add analytics.</h2><p>Search Console helps understand search visibility. GA4 measures site usage. GTM is useful when you need to manage multiple tags. Avoid running direct GA4 and a GTM-managed GA4 tag together unless you intentionally configure duplicate-event prevention.</p></div><Link className="integration-primary" href="/workspace">Go to SEO workspace →</Link></aside>
    
  </div></main>;
}
