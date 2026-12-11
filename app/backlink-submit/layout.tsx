import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Submit a backlink for review",
  robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
};

export default function BacklinkSubmitLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
