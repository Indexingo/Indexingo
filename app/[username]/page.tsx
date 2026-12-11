import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ username: string }> };
const reservedUsernames = new Set(["api","account","admin","about","backlinks","backlink-listings","directory","backlink-submit","contact","faq","public-links","indexing-guide","indexnow","integrations","privacy","robots","services","site-map","terms","u","workspace","login","signup","settings","help","support","search","create","dashboard","profile","root","administrator","favicon.ico","sitemap.xml","robots.txt","auth","sitemap","icon","opengraph-image","error","not-found","global-error","layout","page"]);

async function getPublicProfile(username: string) {
  if (!/^[a-z0-9_]{3,30}$/.test(username) || reservedUsernames.has(username)) return null;
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.from("profiles")
    .select("full_name,username,bio,website,avatar_url,location,social_links,is_public")
    .eq("username", username).eq("is_public", true).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const data = await getPublicProfile(username.toLowerCase());
  if (!data) return { title: "Profile not found", robots: { index: false, follow: false } };
  const name = data.full_name || data.username;
  const description = (data.bio || `Public member profile for ${name} on Indexingo.`).slice(0, 160);
  return {
    title: `${name} (@${data.username})`, description,
    alternates: { canonical: `/${data.username}` },
    robots: { index: true, follow: true },
    openGraph: { title: `${name} | Indexingo`, description, type: "profile", images: data.avatar_url ? [data.avatar_url] : [] },
  };
}

export default async function PublicUsernameProfile({ params }: Props) {
  const { username } = await params;
  const data = await getPublicProfile(username.toLowerCase());
  if (!data) notFound();
  const socials = (data.social_links || {}) as Record<string, string>;
  return <main className="account-page"><div className="account-wrap">
    <section className="account-intro"><span className="account-kicker">INDEXINGO · PUBLIC MEMBER PROFILE</span><h1>{data.full_name || data.username}<br/><em>@{data.username}</em></h1><p>{data.location || "Indexingo community member"}</p></section>
    <section className="account-panel">
      <div className="profile-heading">
        {data.avatar_url ? <img src={data.avatar_url} alt="" width="64" height="64" style={{ borderRadius: 18, objectFit: "cover" }} /> : <div className="avatar-mark">{(data.full_name || "I").slice(0, 1).toUpperCase()}</div>}
        <div><span className="account-kicker">PUBLIC PROFILE</span><h2>{data.full_name || data.username}</h2><p>@{data.username}</p></div>
      </div>
      {data.bio && <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>{data.bio}</p>}
      {data.website && <p><a href={data.website} rel="ugc nofollow noopener noreferrer" target="_blank">Website ↗</a></p>}
      <div className="account-shortcuts">{Object.entries(socials).map(([network, url]) => <a key={network} href={url} rel="ugc nofollow noopener noreferrer" target="_blank">{network} ↗</a>)}</div>
      <p className="field-hint">Personal contact details are private and are not shown on this page.</p>
      <Link href="/">Back to Indexingo ↗</Link>
    </section>
  </div></main>;
}
