import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
type Props={params:Promise<{id:string}>};
async function getListing(id:string){
  const supabase=await createServerSupabaseClient();
  const {data}=await supabase.from("public_backlink_submissions")
    .select("id,source_url,target_url,anchor_text,created_at,reviewed_at")
    .eq("id",id).in("status",["approved","published"]).maybeSingle();
  return data;
}
export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {id}=await params;const item=await getListing(id);
  if(!item)return {title:"Backlink listing not found",robots:{index:false,follow:false}};
  const host=safeHost(item.source_url);
  return {
    title:`Backlink listing from ${host}`,
    description:`Published community backlink listing for ${host}, reviewed by Indexingo.`,
    alternates:{canonical:`/backlink-listings/${item.id}`},
    robots:{index:false,follow:true,googleBot:{index:false,follow:true}},
  };
}
function safeHost(value:string){try{return new URL(value).hostname;}catch{return "Submitted website";}}
export default async function PublicBacklinkDetail({params}:Props){
  const {id}=await params;const item=await getListing(id);if(!item)notFound();
  const host=safeHost(item.source_url);
  const publishedDate=item.reviewed_at||item.created_at;
  return <main className="public-listings-page"><div className="public-listings-wrap">
    <header className="public-listings-hero"><span className="listing-eyebrow">INDEXINGO · REVIEWED LISTING</span>
      <h1>Backlink source <em>details</em></h1><p>This submission was reviewed and published in the Indexingo community directory.</p>
      <div className="listing-count"><strong>{host}</strong><span>Source website</span></div>
    </header>
    <article className="listing-card"><div className="listing-content">
      <span className="listing-status">✓ PUBLISHED AFTER REVIEW</span>
      <h2><a href={item.source_url} target="_blank" rel="ugc nofollow noopener noreferrer">{host} ↗</a></h2>
      <p className="listing-url">{item.source_url}</p>
      {item.anchor_text&&<p>Anchor text: <strong>{item.anchor_text}</strong></p>}
      <p className="listing-target">Destination: <a href={item.target_url} target="_blank" rel="ugc nofollow noopener noreferrer">{item.target_url}</a></p>
      <p>Reviewed: {new Date(publishedDate).toLocaleDateString("en-IN")}</p>
    </div></article>
    <p className="listing-disclaimer">Publication does not guarantee that a search engine will crawl, index, or rank the source page. User-submitted links are marked as user-generated and nofollow.</p>
    <Link href="/backlink-listings">← Back to Indexingo directory</Link> <span> · </span><Link href="/">Return to website home</Link>
  </div></main>;
}
