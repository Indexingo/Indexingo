import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Use & Acceptable Use Policy",
  description: "Terms for using Indexingo SEO tools, community backlink submissions, published listings, advertising and third-party integrations.",
  alternates: { canonical: "/terms" },
  openGraph: { title: "Indexingo Terms of Use", description: "Use Indexingo responsibly, lawfully and transparently.", url: "/terms", type: "website" }
};

export default function TermsPage() {
 return <div className="site-page"><div className="page-wrap"><main className="subpage-content legal-content">
  <span className="page-eyebrow">PLATFORM RULES · FAIR USE · TRANSPARENCY</span>
  <h1>Terms of <em>Use.</em></h1>
  <p className="page-lead">Last updated: 8 December 2026</p>
  <p>By accessing Indexingo, you agree to use the website and its features lawfully and responsibly. If you do not agree with these terms, do not use the service.</p>

  <h2>1. What Indexingo provides</h2>
  <p>Indexingo provides technical SEO tools, URL checks, indexing guidance, monitoring workflows and a moderated community directory for backlink submissions. Tools and reports are informational and may depend on public websites, connected accounts and third-party APIs.</p>

  <h2>2. No ranking or indexing guarantee</h2>
  <p>Indexingo does not control Google or other search engines. Submitting a URL, publishing a listing, using IndexNow, or seeing a successful technical check does not guarantee crawling, indexing, ranking, traffic, conversions or backlink value. Search engines make their own decisions and may ignore, crawl later, deindex or change how they treat a page or link.</p>

  <h2>3. Acceptable and prohibited use</h2>
  <p>You may use Indexingo only for lawful purposes and for websites, accounts and data that you own or are authorized to manage. You must not:</p>
  <ul>
   <li>submit unlawful, fraudulent, deceptive, defamatory, harassing, hateful or otherwise harmful material;</li>
   <li>upload malware, malicious scripts, phishing pages, harmful files or content intended to compromise another person or system;</li>
   <li>infringe copyright, trademarks, privacy, publicity or other rights, or impersonate another person or organization;</li>
   <li>publish personal data about another person without a lawful basis and any required permission;</li>
   <li>use the platform for spam, fake identities, fake reviews, automated abuse, deceptive link schemes or attempts to manipulate search results;</li>
   <li>attempt to bypass authentication, access controls, moderation, rate limits or security protections;</li>
   <li>interfere with the availability, integrity or security of the website or its providers.</li>
  </ul>

  <h2>4. Backlink submission and moderation</h2>
  <p>You confirm that you have the rights and authority to submit the URLs, text, images and files you provide. Submissions may be checked for safety, relevance, accuracy, duplicate content, rights issues and compliance with these terms. Every user submission is subject to administrator review. It is not public until approved and published by the platform.</p>
  <p>Indexingo may reject, edit for safety, unpublish, remove or restrict a submission where reasonably necessary for legal compliance, user safety, quality, security or policy enforcement. Approval is not an endorsement of the external website or a guarantee that the backlink remains live.</p>

  <h2>5. User content and permission to display</h2>
  <p>You retain ownership of content you lawfully own. By submitting it, you grant Indexingo a limited, non-exclusive permission to store, review, format and display the material as needed to moderate and operate the requested directory feature. This permission ends when the content is removed, subject to backup cycles and lawful retention requirements. You are responsible for obtaining any third-party permissions required for your submission.</p>

  <h2>6. Public profiles and account security</h2>
  <p>Keep your sign-in credentials confidential and provide accurate account details. You are responsible for activity carried out through your account, except where applicable law provides otherwise. Public profiles are optional and private by default. Do not put passwords, financial credentials, government identity numbers or private contact information in public profile fields.</p>

  <h2>7. Privacy and personal data</h2>
  <p>Our <a href="/privacy">Privacy Policy</a> explains how account, profile, workspace, submission, analytics and advertising information may be processed. We aim to follow applicable privacy and data-protection requirements, including the DPDP Act, 2023 and DPDP Rules, 2025 as and when their provisions commence. Do not submit personal data that you are not authorized to provide. You can contact <a href="mailto:indexingosupport@gmail.com">indexingosupport@gmail.com</a> for privacy requests or grievances.</p>

  <h2>8. Intellectual property and complaints</h2>
  <p>Respect copyright, trademarks and other intellectual-property rights. If you believe material on Indexingo infringes your rights or is unlawful, send the relevant page URL, a description of the concern and sufficient information to verify the complaint to <a href="mailto:indexingosupport@gmail.com?subject=Indexingo%20Content%20Complaint">indexingosupport@gmail.com</a>. We will review complaints and take action where appropriate under applicable law.</p>

  <h2>9. Third-party services and advertising</h2>
  <p>Some features depend on external providers, including hosting, authentication, analytics, Google Search Console and advertising services. Their availability, policies and terms are controlled by those providers. Ads may be displayed through configured advertising partners such as Google AdSense. Advertising does not change the technical results or editorial moderation decisions made by Indexingo.</p>

  <h2>10. Availability, changes and limitation</h2>
  <p>We may update, suspend or discontinue features to maintain security, comply with law or improve the service. We make reasonable efforts to keep information useful and current, but tools and reports may be incomplete or temporarily unavailable. To the extent permitted by law, Indexingo is provided without a promise of uninterrupted availability or a particular SEO outcome. Nothing in these terms excludes rights or remedies that cannot legally be excluded.</p>

  <h2>11. Governing law and contact</h2>
  <p>These terms are governed by applicable laws of India, subject to mandatory legal protections and the jurisdiction of competent courts. Questions, content complaints or grievances may be sent to <a href="mailto:indexingosupport@gmail.com">indexingosupport@gmail.com</a>.</p>
 </main></div></div>;
}