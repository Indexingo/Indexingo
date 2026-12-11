import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import "../directory.css";

export const revalidate = 60;
type Props = { params: Promise<{ id: string }> };
type Listing = { id:string; source_url:string; target_url:string; anchor_text:string|null; created_at:string; backlink_type:string|null; backlink_category:string|null; submission_content:string|null };

function safeUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try { const url=new URL(value); if(!["http:","https:"].includes(url.protocol)||url.username||url.password)return null; return {href:url.toString(),host:url.hostname}; } catch { return null; }
}
async function getListing(id:string) {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!url||!key||!/^[0-9a-f-]{36}$/i.test(id))return null;
  try {
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data,error}=await db.from("public_backlink_submissions").select("id,source_url,target_url,anchor_text,created_at,backlink_type,backlink_category,submission_content").eq("id",id).eq("status","published").maybeSingle();
    if(error||!data)return null;
    const source=safeUrl(data.source_url),target=safeUrl(data.target_url);
    return source&&target?{...data,sourceHost:source.host,safeSourceUrl:source.href,safeTargetUrl:target.href}:null;
  } catch{return null;}
}
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {id}=await params; const row=await getListing(id);
 if(!row)return {title:"Listing not found",robots:{index:false,follow:false}};
 return {title:"Backlink placement on "+row.sourceHost,description:"Reviewed community backlink listing on "+row.sourceHost,alternates:{canonical:"/directory/"+id}};
}
export default async function DirectoryListingPage({params}:Props){
 const {id}=await params; const row=await getListing(id); if(!row)notFound();
 const plain=(row.submission_content||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\\s+/g," ").trim().slice(0,1800);
 return <main className="directory-page"><div className="directory-wrap">
  <header className="directory-hero"><span className="directory-eyebrow">INDEXINGO · MODERATED LISTING</span><h1>Backlink <em>placement</em></h1><p>This public record describes a community-submitted backlink. Publication confirms moderation on Indexingo; it does not guarantee third-party availability or search indexing.</p><Link className="directory-submit" href="/directory">← Back to directory</Link></header>
  <article className="directory-card directory-detail"><div className="directory-card-content"><span className="directory-status">✓ PUBLISHED · REVIEWED</span><h2>{row.sourceHost}</h2><p>Backlink type: <strong>{row.backlink_type||row.backlink_category||"Community submission"}</strong></p><p>Source page: <a href={row.safeSourceUrl} target="_blank" rel="ugc nofollow noopener noreferrer">{row.safeSourceUrl}</a></p><p>Destination page: <a href={row.safeTargetUrl} target="_blank" rel="nofollow noopener noreferrer">{row.safeTargetUrl}</a></p>{row.anchor_text&&<p>Anchor text: <strong>{row.anchor_text}</strong></p>}{plain&&<section className="directory-submitted-content"><h3>Submitted context</h3><p>{plain}</p></section>}<p className="directory-disclaimer">External links are user-generated. Indexingo cannot guarantee external availability, crawling, indexing, rankings or SEO outcomes.</p></div></article>
 </div></main>;
}
