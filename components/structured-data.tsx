const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://indexingo.vercel.app").replace(/\/$/, "");

const graph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": site + "/#organization",
      name: "Indexingo",
      url: site,
      logo: { "@type": "ImageObject", url: site + "/indexingo-brand-logo.png" },
      email: "rishabhgoko@gmail.com",
      telephone: "+91-73111-70851",
    },
    {
      "@type": "WebSite",
      "@id": site + "/#website",
      url: site,
      name: "Indexingo",
      publisher: { "@id": site + "/#organization" },
      inLanguage: "en",
    },
    {
      "@type": "SoftwareApplication",
      "@id": site + "/#software",
      name: "Indexingo",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: site,
      description: "A practical technical SEO workspace for public URL audits, crawlability checks and Google Search Console inspection workflows.",
    },
  ],
};

export default function StructuredData() {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, "\\u003c") }} />;
}
