import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SEO & Backlink Audit Workspace",
  description: "Run bulk backlink URL checks, review core technical SEO signals and inspect Google index data for Search Console properties you manage.",
  alternates: { canonical: "/workspace" },
  openGraph: {
    title: "Indexingo SEO & Backlink Audit Workspace",
    description: "Bulk backlink URL diagnostics, technical SEO checks and Google Search Console inspection in one workspace.",
    url: "/workspace",
    type: "website",
  },
};

export default function WorkspaceLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
