import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SEO & Analytics Integrations",
  description: "Explore Indexingo connections for Google Search Console, Google Analytics 4, Google Tag Manager and Microsoft Clarity.",
  alternates: { canonical: "/integrations" },
  openGraph: {
    title: "Indexingo Integrations",
    description: "Connect search and analytics tools to your technical SEO workflow.",
    url: "/integrations",
    type: "website",
  },
};

export default function IntegrationsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
