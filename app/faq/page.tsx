import type { Metadata } from "next";
import { getPublicRows } from "@/lib/site-data";

export const metadata: Metadata = {
  title: "SEO & Backlink Audit FAQs",
  description: "Learn how Indexingo audits public URLs, checks backlink page health, uses Google Search Console and supports technical SEO workflows.",
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "Indexingo SEO & Backlink Audit FAQs",
    description: "Clear answers about technical SEO audits, backlink checks and Google indexing limitations.",
    url: "/faq",
    type: "website"
  }
};

type FAQ = { id: string; question: string; answer: string };
type DynamicFAQ = { id: string; question: string; answer: string };

const coreFAQs: FAQ[] = [
  {
    id: "what-is-indexingo",
    question: "What is Indexingo?",
    answer: "Indexingo is a technical SEO and backlink audit workspace. It checks selected signals on publicly accessible URLs and can show Google Search Console URL Inspection data for properties available to the connected Google account."
  },
  {
    id: "backlink-audit",
    question: "Can Indexingo audit backlink URLs?",
    answer: "Yes. You can check publicly accessible backlink-page URLs in bulk for HTTP responses, redirects, page titles, meta descriptions, headings, canonical signals, robots directives and robots.txt availability. These checks do not determine whether a link is valuable or guarantee that Google has indexed the page."
  },
  {
    id: "index-backlinks",
    question: "Can Indexingo submit third-party backlinks to Google for indexing?",
    answer: "No. Indexingo does not submit third-party backlink pages to Google. Only the site owner or an authorised user can manage that website's Search Console property. Google independently decides what it crawls and indexes."
  },
  {
    id: "gsc-verification",
    question: "Can Indexingo verify whether my own website page is indexed?",
    answer: "If you connect a Google account with access to the relevant Search Console property, Indexingo can request read-only URL Inspection data from Google. The result reflects Google's reported indexed view and is not a live indexing request."
  },
  {
    id: "seo-checks",
    question: "What technical SEO signals does Indexingo check?",
    answer: "The current URL audit checks HTTP status, redirects, title, meta description, H1 presence, canonical URL, meta robots, X-Robots-Tag and robots.txt availability. It is a first-pass technical check, not a complete SEO crawler."
  },
  {
    id: "ranking-guarantee",
    question: "Does a successful audit guarantee rankings or indexing?",
    answer: "No. A successful technical check does not guarantee crawling, indexing, rankings, traffic or conversions. Search engines make their own decisions based on many technical, content and quality signals."
  },
  {
    id: "geo-aeo",
    question: "Does Indexingo guarantee visibility in AI search or answer engines?",
    answer: "No. Clear content, useful answers, trustworthy sources and accessible technical foundations can support discoverability, but no tool can guarantee citations or placement in AI-generated answers."
  }
];

export default async function FAQPage() {
  const rows = await getPublicRows<DynamicFAQ>(
    "faq_items",
    "select=id,question,answer&is_active=eq.true&order=sort_order.asc"
  );
  const additional = rows
    .filter((row) => row.question && row.answer)
    .map((row) => ({ id: "custom-" + row.id, question: row.question, answer: row.answer }));
  const seen = new Set(coreFAQs.map((item) => item.question.toLowerCase()));
  const items = [
    ...coreFAQs,
    ...additional.filter((item) => {
      const key = item.question.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
  ];

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer }
    }))
  };

  return (
    <div className="site-page">
      <div className="page-wrap">
        
        <main className="subpage-content">
          <span className="page-eyebrow">INDEXINGO KNOWLEDGE CENTRE</span>
          <h1>SEO &amp; backlink audit <em>questions.</em></h1>
          <p className="page-lead">
            Straightforward answers about URL checks, backlink diagnostics, Google Search Console and what Indexingo can — and cannot — verify.
          </p>
          <section className="faq-page-grid" aria-label="Frequently asked questions">
            {items.map((item) => (
              <article className="glass-panel faq-page-card" key={item.id}>
                <h2>{item.question}</h2>
                <p>{item.answer}</p>
              </article>
            ))}
          </section>
        </main>
        
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}
