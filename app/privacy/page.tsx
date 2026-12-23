import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy & DPDP Notice",
  description: "Indexingo's privacy notice explains account data, backlink submissions, cookies, advertising, security and privacy rights under applicable Indian law.",
  alternates: { canonical: "/privacy" },
  openGraph: { title: "Indexingo Privacy Policy", description: "How Indexingo collects, uses, protects and retains personal data.", url: "/privacy", type: "website" }
};

export default function PrivacyPage() {
  return <div className="site-page"><div className="page-wrap"><main className="subpage-content legal-content">
    <span className="page-eyebrow">PRIVACY · TRANSPARENCY · USER RIGHTS</span>
    <h1>Privacy <em>Policy.</em></h1>
    <p className="page-lead">Last updated: 8 December 2026 · Applies to Indexingo websites, accounts and services</p>
    <p>Indexingo aims to handle personal data lawfully, fairly and transparently. This notice explains what information we process, why we use it, which service providers may process it, how long it is retained and how you can exercise privacy rights. We do not sell personal data. We do not knowingly use account information for unrelated purposes.</p>

    <h2>1. Who operates Indexingo</h2>
    <p>Indexingo is operated as Rishabh Web &amp; Digital Operations. For privacy questions, data requests or grievances, contact the platform privacy contact at <a href="mailto:indexingosupport@gmail.com">indexingosupport@gmail.com</a>. Please include only the minimum information needed to identify your account or request. Do not email passwords, payment card details or government identity documents.</p>

    <h2>2. Personal data we may process</h2>
    <ul>
      <li><strong>Account and identity details:</strong> email address, username, display name, authentication identifiers and account status. Passwords are handled by the authentication provider; Indexingo does not need to view your plain-text password.</li>
      <li><strong>Profile details:</strong> profile photo, website, biography, location and social links you choose to add. A profile is private by default unless you turn on public visibility.</li>
      <li><strong>Private profile details:</strong> phone number and address fields, if you choose to provide them. These are stored separately from the public profile and are not intended for public display.</li>
      <li><strong>SEO workspace information:</strong> websites and URLs you submit, audit results, backlink-monitoring records, indexing checks and connected Google Search Console information that you authorize.</li>
      <li><strong>Backlink submissions:</strong> source and destination URLs, anchor text, selected submission type, content, metadata, optional attachments, moderation status and the consent record associated with a submission.</li>
      <li><strong>Support and security information:</strong> messages you send, relevant technical logs, timestamps, device/browser information and records needed to investigate abuse or protect accounts.</li>
      <li><strong>Billing information:</strong> if paid services are enabled, payment or subscription status and provider references may be processed. Payment credentials are handled by the payment provider where applicable.</li>
      <li><strong>Cookie and advertising information:</strong> preferences and limited device or usage information processed by analytics or advertising services where enabled and permitted.</li>
    </ul>

    <h2>3. Purposes and lawful basis</h2>
    <p>We use information to create and secure accounts; provide requested SEO tools; save workspace results; receive and moderate backlink submissions; publish approved public-facing material; respond to support requests; prevent fraud, spam and security incidents; maintain service reliability; measure site performance; display and measure advertising where configured; and meet applicable legal obligations. Where consent is required, we ask for it before the relevant optional processing and provide a way to change or withdraw that choice.</p>

    <h2>4. Public profiles and backlink listings</h2>
    <p>Profile visibility is off by default. If you enable it, the profile fields shown in the profile settings may be visible at your public username URL. Do not publish another person's personal data without permission or a lawful basis.</p>
    <p>Backlink submissions are reviewed before publication. If approved and published, the source URL, destination URL, anchor text and selected public submission information may appear in the public directory. Private account identifiers, private profile details, moderation notes and private storage paths are not intended to appear publicly. We may reject, restrict or remove content that is unlawful, misleading, unsafe, infringing, abusive or contrary to the submission rules.</p>

    <h2>5. Cookies, analytics and Google advertising</h2>
    <p>Indexingo may use essential cookies or similar technologies for sign-in, security and requested features. Optional analytics may include Google Analytics 4, Google Tag Manager or Microsoft Clarity where configured and enabled according to your privacy choices. Google AdSense or other advertising services may use cookies, device identifiers, IP address and ad-interaction signals to deliver, limit, measure or personalize ads, subject to the controls and consent requirements that apply to your region. Google and other providers process information under their own privacy terms. You can change available choices through the site's Privacy Settings and the controls provided by those services.</p>

    <h2>5A. Google sign-in and Google user data</h2>
    <p>Google sign-in is optional. When you choose “Continue with Google”, Indexingo uses Google OAuth / OpenID Connect and requests only the <code>openid</code>, <code>email</code> and <code>profile</code> identity scopes for this sign-in flow. These scopes let Google authenticate the account and return basic identity information, such as a stable account identifier, email address and basic profile details. Indexingo does not request Gmail or Google Drive access as part of basic account sign-in.</p>
    <p>We use the identity information returned through Google sign-in to authenticate you and associate the sign-in with your Indexingo account. We do not sell Google user data or use it for purposes unrelated to the sign-in feature. Any separate Google integration, such as a Search Console connection, is optional, requires its own authorization and must explain the access it needs before you grant it. You can review or revoke Google account connections through your Google Account settings.</p>
    <p>Indexingo aims to follow Google's OAuth 2.0 policies, including requesting only scopes needed for the feature, accurately describing the app and its use of data, and protecting tokens and account information. Read <a href="https://developers.google.com/identity/protocols/oauth2/policies" target="_blank" rel="noreferrer">Google's OAuth 2.0 policies</a> and <a href="https://developers.google.com/identity/protocols/oauth2" target="_blank" rel="noreferrer">Google's OAuth 2.0 documentation</a>. This description does not mean Google has reviewed or certified Indexingo.</p>

    <h2>6. Service providers and sharing</h2>
    <p>We may use infrastructure and service providers to host the website, authenticate accounts, store database records and files, process analytics, provide advertising, or deliver features you request. Current configured providers may include Vercel, Supabase, Google services and Microsoft Clarity. They may process data on our behalf or under their own terms. We do not sell personal data or provide it to unrelated parties for their independent marketing. We may disclose information when required by law, to respond to valid legal process, to protect users and the service, or to establish or defend legal claims.</p>

    <h2>7. Retention and deletion</h2>
    <p>We retain personal data only for as long as reasonably necessary for the purpose for which it was collected, account operation, moderation, security, dispute resolution and applicable legal requirements. When data is no longer required, we will delete or de-identify it, subject to lawful retention needs and backup/system deletion cycles. Public content may remain visible until it is removed from the directory and relevant caches or search-engine copies refresh. Contact us to request account or content deletion.</p>

    <h2>8. Security safeguards</h2>
    <p>We use access controls, authenticated sessions, database row-level security, restricted storage policies and transport security provided by our infrastructure to protect information. Administrative access is restricted to authorized accounts. No website, storage system or transmission method can be guaranteed completely secure. We investigate suspected incidents and follow breach response and notification requirements applicable to the service.</p>

    <h2>9. Your privacy rights and requests</h2>
    <p>Subject to applicable law and its commencement provisions, you may request access to information about your personal data, correction or updating, erasure where retention is not legally required, withdrawal of consent, grievance redressal and information about how to exercise available rights. Email <a href="mailto:indexingosupport@gmail.com?subject=Indexingo%20Privacy%20Request">indexingosupport@gmail.com</a> with the subject “Indexingo Privacy Request”. We may ask for proportionate account verification before acting. We aim to acknowledge privacy requests promptly and respond within the period required by applicable law.</p>

    <h2>10. Children and age-sensitive processing</h2>
    <p>Indexingo's account and publishing tools are designed for people who are legally able to use the relevant services. The Digital Personal Data Protection framework treats a person under eighteen as a child. Where the law requires verifiable parental consent or additional safeguards, the service must obtain and apply those safeguards before processing a child's personal data. Do not submit a child's personal data in public profiles, backlink content or support forms. If you believe a child's information has been submitted, contact the privacy address so it can be reviewed.</p>

    <h2>11. Indian legal framework and phased commencement</h2>
    <p>Indexingo seeks to operate consistently with applicable Indian requirements, which may include the Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025; the Information Technology Act, 2000 and applicable rules; consumer-protection requirements where relevant to a service or transaction; intellectual-property and copyright laws; and applicable tax, cybersecurity and other legal obligations. The DPDP Act and Rules have staged commencement dates. This notice is intended to describe our privacy approach and does not claim that every provision has already commenced or certify that the platform is fully compliant. We will update controls as applicable provisions take effect.</p>

    <h2>12. Updates and contact</h2>
    <p>We may update this notice when the platform, providers or legal requirements change. The version shown when a backlink submission is made is recorded with that submission. Privacy contact: <a href="mailto:indexingosupport@gmail.com">indexingosupport@gmail.com</a>.</p>
  </main></div></div>;
}