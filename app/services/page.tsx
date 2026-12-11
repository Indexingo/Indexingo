import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "SEO & Backlink Audit Capabilities",
  description: "Explore Indexingo's technical SEO checks, bulk backlink URL diagnostics and Google Search Console URL inspection workflow.",
  alternates: { canonical: "/services" },
  openGraph: {
    title: "SEO & Backlink Audit Capabilities | Indexingo",
    description: "Review technical URL health, backlink page signals and Google Search Console inspection data.",
    url: "/services",
    type: "website"
  }
};

const capabilities = [
  {
    number: "01",
    title: "Technical URL health checks",
    summary: "Find common crawlability and indexability signals on public pages.",
    details: "Review HTTP status, redirects, page titles, meta descriptions, H1 presence, canonical signals, robots directives and robots.txt availability."
  },
  {
    number: "02",
    title: "Bulk backlink page diagnostics",
    summary: "Review multiple backlink destination pages in one controlled workflow.",
    details: "Import public backlink-page URLs from a CSV or text file, check technical responses in batches and export the findings for further review. A technical pass does not prove link quality or Google indexing."
  },
  {
    number: "03",
    title: "Google Search Console inspection",
    summary: "View Google's reported indexing information for properties you can access.",
    details: "Connect an authorised Google account, select an available Search Console property and inspect a URL using Google's read-only URL Inspection API."
  },
  {
    number: "04",
    title: "SEO, GEO and AEO learning resources",
    summary: "Build a stronger content and discoverability process with practical guidance.",
    details: "Use clear explanations about crawlability, helpful content, source credibility and answer-focused structure. These resources are guidance, not a promise of search rankings or AI citations."
  }
];

export default function ServicesPage() {
  return (
    <div className="site-page">
      <div className="page-wrap">
        
        <main className="subpage-content">
          <span className="page-eyebrow">INDEXINGO PLATFORM</span>
          <h1>SEO and backlink insights, <em>in one workspace.</em></h1>
          <p className="page-lead">
            Indexingo brings technical URL checks, bulk backlink-page diagnostics and Google Search Console inspection into one practical workflow. Each result is labelled according to what the tool can actually verify.
          </p>
          <section className="service-grid" aria-label="Indexingo platform capabilities">
            {capabilities.map((item) => (
              <article className="glass-panel service-card" key={item.number}>
                <span className="story-icon">{item.number}</span>
                <h2>{item.title}</h2>
                <p className="service-summary">{item.summary}</p>
                <p>{item.details}</p>
                <a href="/workspace">Open workspace <span>↗</span></a>
              </article>
            ))}
          </section>
          <section className="page-callout">
            <div>
              <h2>Start with a technical check.</h2>
              <p>Audit public URLs, then use Search Console for properties you manage.</p>
            </div>
            <a className="header-cta" href="/workspace">Open SEO workspace ↗</a>
          </section>
          <p className="page-lead">
            Important: Indexingo does not submit third-party backlink pages to Google and cannot guarantee crawling, indexing, rankings, traffic or AI-search citations.
          </p>
        </main>
        
      </div>
    </div>
  );
}
