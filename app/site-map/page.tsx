import type { Metadata } from "next";
import Link from "next/link";
import "./site-map.css";

export const metadata: Metadata = {
  title: "Website Sitemap",
  description: "Browse the Indexingo website directory, URL audit tools, indexing guides, integrations and policies.",
  alternates: { canonical: "/site-map" },
};

const groups = [
  { title: "Explore Indexingo", description: "Learn about the platform and the team behind it.", links: [{ label: "Home", href: "/" }, { label: "About Indexingo", href: "/about" }, { label: "Services", href: "/services" }, { label: "Contact", href: "/contact" }] },
  { title: "SEO resources", description: "Use the tools and practical guides for your technical SEO workflow.", links: [{ label: "URL audit workspace", href: "/workspace" }, { label: "Backlink monitor", href: "/backlinks" }, { label: "Public backlink listings", href: "/backlink-listings" }, { label: "IndexNow URL submission", href: "/indexnow" }, { label: "Indexing guide", href: "/indexing-guide" }, { label: "SEO blog & articles", href: "/blog" }, { label: "Integrations", href: "/integrations" }, { label: "Frequently asked questions", href: "/faq" }] },
  { title: "Policies & account", description: "Review the site policies and manage your Indexingo account.", links: [{ label: "Privacy policy", href: "/privacy" }, { label: "Terms of use", href: "/terms" }, { label: "My account", href: "/account" }, { label: "Crawler access guide", href: "/robots" }] },
];

export default function SiteMapPage() {
  return <main className="site-page sitemap-page"><div className="sitemap-wrap">
    <section className="sitemap-hero subpage-content"><span className="page-eyebrow">INDEXINGO DIRECTORY</span><h1>Everything in<br/><em>one clear map.</em></h1><p className="page-lead">Browse the main sections, SEO tools and helpful resources available across Indexingo.</p>
      <div className="sitemap-actions"><a className="sitemap-primary" href="/sitemap.xml">Open XML sitemap ↗</a><a className="sitemap-secondary" href="/robots.txt">View robots.txt ↗</a></div>
    </section>
    <section className="sitemap-grid" aria-label="Website sections">
      {groups.map(group => <article className="sitemap-card glass-panel" key={group.title}><span className="sitemap-card-kicker">INDEXINGO / DIRECTORY</span><h2>{group.title}</h2><p>{group.description}</p><ul>{group.links.map(link => <li key={link.href}><Link href={link.href}>{link.label}<span>↗</span></Link></li>)}</ul></article>)}
    </section>
    <aside className="sitemap-technical glass-panel"><div><span className="sitemap-card-kicker">FOR SEARCH, AI &amp; SECURITY</span><h2>Technical discovery files</h2><p>Use the XML sitemap and robots.txt for crawler discovery, llms.txt for a concise AI-readable index, llms-full.txt for expanded product context, and security.txt to report website vulnerabilities.</p></div><div className="sitemap-file-links"><a href="/sitemap.xml">sitemap.xml <span>↗</span></a><a href="/robots.txt">robots.txt <span>↗</span></a><a href="/llms.txt">llms.txt <span>↗</span></a><a href="/llms-full.txt">llms-full.txt <span>↗</span></a><a href="/.well-known/security.txt">security.txt <span>↗</span></a></div></aside>
    
  </div></main>;
}
