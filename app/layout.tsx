import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./responsive-polish.css";
import "./cookie-consent.css";
import "./site-header.css";
import { ThemeProvider } from "@/components/theme-provider";
import CookieConsent from "@/components/cookie-consent";
import AnalyticsConsent from "@/components/analytics-consent";
import StructuredData from "@/components/structured-data";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://indexingo.vercel.app").replace(/\/$/, "");
const indexingoIcon = "/indexingo-icon.svg?v=4";
const configuredGtmId = process.env.NEXT_PUBLIC_GTM_ID?.trim() || "GTM-PGN33W9V";
const gtmId = configuredGtmId && /^GTM-[A-Z0-9]+$/.test(configuredGtmId) ? configuredGtmId : undefined;
const configuredGa4Id = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID?.trim() || "G-EHC9HXMXFT";
const ga4Id = /^G-[A-Z0-9]+$/.test(configuredGa4Id) ? configuredGa4Id : undefined;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Indexingo | SEO & Backlink Audit Workspace", template: "%s | Indexingo" },
  description: "Audit technical SEO signals and backlink page URLs in bulk, then inspect Google Search Console data for properties you manage with Indexingo.",
  applicationName: "Indexingo",
  keywords: ["Indexingo", "Indexingo SEO toolkit", "Indexingo URL audit", "Indexingo backlink monitor", "Indexingo backlink directory", "URL indexing tool", "technical SEO audit", "Google Search Console inspection", "bulk URL audit", "crawlability checks"],
  verification: {
    google: "q8yAah-m4EqiS9ZSS5EA5uQcQikN3mkDHVk2PIUE7HE",
    yandex: "729b13d4ec954443",
    other: { "msvalidate.01": "41C5FFEA52B4C525C6111BD39F5695BC" },
  },
  icons: {
    icon: [{ url: indexingoIcon, type: "image/svg+xml", sizes: "any" }],
    shortcut: [{ url: indexingoIcon, type: "image/svg+xml" }],
    apple: [{ url: indexingoIcon }],
  },
  openGraph: {
    title: "Indexingo | URL Indexing & Technical SEO Toolkit",
    description: "Technical SEO checks, bulk backlink URL audits and Google Search Console inspection workflows.",
    type: "website", siteName: "Indexingo", url: siteUrl,
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Indexingo URL indexing and technical SEO toolkit" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Indexingo | URL Indexing & Technical SEO Toolkit",
    description: "Bulk URL audits, crawlability checks and Google Search Console inspection workflows.",
    images: ["/opengraph-image"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><script dangerouslySetInnerHTML={{ __html: `try { var t = localStorage.getItem("indexingo-theme"); if (t !== "dark" && t !== "light") t = "light"; document.documentElement.dataset.theme = t; document.documentElement.classList.toggle("theme-dark", t === "dark"); document.body.dataset.theme = t; document.body.classList.toggle("theme-dark", t === "dark"); } catch (e) {}` }} /><ThemeProvider>
    <StructuredData />
    <SiteHeader />
    {children}
    <SiteFooter />
    <AnalyticsConsent gtmId={gtmId} ga4Id={ga4Id} />
    <CookieConsent />
  </ThemeProvider></body></html>;
}
