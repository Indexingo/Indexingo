import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Account",
  description: "Manage your private Indexingo account and profile.",
  robots: { index: false, follow: false, nocache: true },
};

export default function AccountLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
