import type { MetadataRoute } from "next";
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://indexingo.vercel.app").replace(/\/$/, "");
export default function robots(): MetadataRoute.Robots {
return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/account", "/admin", "/auth/", "/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"] }], sitemap: siteUrl + "/sitemap.xml" };
}