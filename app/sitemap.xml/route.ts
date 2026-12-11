import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { blogPosts } from "@/lib/blog-posts";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 300;
const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://indexingo.vercel.app").replace(/\/$/, "");
const paths = ["","/about","/services","/workspace","/backlinks","/directory","/public-links","/indexnow","/indexing-guide","/integrations","/faq","/contact","/blog","/privacy","/terms","/site-map","/robots"];
const esc = (s:string) => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
const iso = (s?:string|null) => s ? new Date(s).toISOString() : new Date().toISOString();
export async function GET(){
 const entries=new Map<string,{lastmod?:string;freq:string;priority:string}>();
 for(const path of paths)entries.set(base+path,{freq:path===""?"weekly":"monthly",priority:path===""?"1.0":"0.6"});
 for(const post of blogPosts)entries.set(base+"/blog/"+encodeURIComponent(post.slug),{lastmod:iso(post.publishedAt),freq:"monthly",priority:"0.7"});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(url&&key){const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const [profiles,listings]=await Promise.all([
   db.from("profiles").select("username,updated_at").eq("is_public",true).not("username","is",null).limit(50000),
   db.from("public_backlink_submissions").select("id,created_at").eq("status","published").order("created_at",{ascending:false}).limit(50000)
  ]);
  for(const row of profiles.data||[])if(row.username)entries.set(base+"/"+encodeURIComponent(row.username),{lastmod:iso(row.updated_at),freq:"monthly",priority:"0.5"});
  for(const row of listings.data||[])if(row.id)entries.set(base+"/directory/"+encodeURIComponent(row.id),{lastmod:iso(row.created_at),freq:"monthly",priority:"0.5"});
  if(listings.data?.[0]?.created_at)entries.set(base+"/directory",{lastmod:iso(listings.data[0].created_at),freq:"weekly",priority:"0.7"});
 }
 const body=Array.from(entries.entries()).map(([loc,v])=>"<url><loc>"+esc(loc)+"</loc>"+(v.lastmod?"<lastmod>"+esc(v.lastmod)+"</lastmod>":"")+"<changefreq>"+v.freq+"</changefreq><priority>"+v.priority+"</priority></url>").join("\n");
 const output="<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<?xml-stylesheet type=\"text/xsl\" href=\"/sitemap.xsl\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n"+body+"\n</urlset>";
 return new NextResponse(output,{headers:{"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=0, s-maxage=300, stale-while-revalidate=600"}});
}