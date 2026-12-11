import type { Metadata } from "next";
import Link from "next/link";
import "./robots-page.css";

export const metadata: Metadata = {
  title: "Robots.txt Guide",
  description: "Understand Indexingo's crawler access rules and open the live robots.txt file.",
  alternates: { canonical: "/robots" },
};

const rules = [
  { label: "All search crawlers", value: "User-agent: *" },
  { label: "Public website pages", value: "Allow: /" },
  { label: "Private API endpoints", value: "Disallow: /api/" },
  { label: "Member account area", value: "Disallow: /account" },
  { label: "Admin area", value: "Disallow: /admin" },
  { label: "Sitemap discovery", value: "Sitemap: /sitemap.xml" },
];

export default function RobotsGuidePage() {
  return <main className="site-page robots-guide-page"><div className="robots-guide-wrap">
    <section className="robots-guide-hero"><span className="page-eyebrow">INDEXINGO / CRAWLER ACCESS</span><h1>Clear rules for<br/><em>search crawlers.</em></h1><p className="page-lead">A readable overview of Indexingo crawler directives. The live robots.txt remains a standards-compliant plain-text file for search engines; this page provides the designed, visitor-friendly explanation.</p><div className="robots-guide-actions"><a href="/robots.txt" className="robots-guide-primary">Open live robots.txt ↗</a><Link href="/site-map" className="robots-guide-secondary">Website directory</Link></div></section>
    <section className="robots-rule-grid" aria-label="Crawler directives">{rules.map(rule=><article className="robots-rule-card glass-panel" key={rule.label}><span>{rule.label}</span><code>{rule.value}</code></article>)}</section>
    <section className="robots-guide-note glass-panel"><div><span className="page-eyebrow">IMPORTANT</span><h2>What this file does</h2><p>Robots.txt gives cooperative crawlers guidance about which URLs they may request. Indexingo disallows crawling of API, account and admin paths. These rules are not access controls; private pages must still be protected by authentication and server-side authorization.</p></div><Link href="/sitemap.xml">View XML sitemap ↗</Link></section>
  </div></main>;
}
