"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {getSupabaseBrowserClient} from "@/lib/supabase/client";
import "../admin.css";
type Profile={id:string;username:string|null;full_name:string;website:string|null;is_public:boolean;updated_at:string};
export default function AdminProfilesPage(){
 const [items,setItems]=useState<Profile[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [busy,setBusy]=useState("");
 async function load(){const client=getSupabaseBrowserClient();if(!client){setError("Account service is not configured.");setLoading(false);return;}
 const {data:auth}=await client.auth.getUser();if(!auth.user){setError("Admin sign-in required.");setLoading(false);return;}
 const {data,error}=await client.rpc("admin_list_profiles",{p_limit:500});
 if(error)setError(error.message);else setItems(data||[]);setLoading(false);}
 useEffect(()=>{void load();},[]);
 async function setPublic(profile:Profile,next:boolean){const client=getSupabaseBrowserClient();if(!client)return;setBusy(profile.id);setError("");
 const {error}=await client.rpc("admin_set_profile_visibility",{p_profile_id:profile.id,p_is_public:next});
 if(error)setError(error.message);else setItems(old=>old.map(p=>p.id===profile.id?{...p,is_public:next,updated_at:new Date().toISOString()}:p));setBusy("");}
 return <main className="admin-page"><div className="admin-wrap"><Link href="/admin">← Admin control center</Link><section className="admin-hero"><span className="admin-eyebrow">INDEXINGO · ADMIN</span><h1>Member <span>Profiles</span></h1><p>Approve or unpublish public member profile pages. Private profile data is deliberately not displayed. Approved public profile URLs are added to the live XML sitemap.</p></section><section className="admin-panel">
 {error&&<p role="alert">{error}</p>}{loading?<p>Loading profiles…</p>:<><p>{items.length} profile records</p><div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",minWidth:760}}><thead><tr><th align="left">Member</th><th align="left">Visibility</th><th align="left">Website</th><th align="left">Updated</th><th>Profile</th><th>Approval</th></tr></thead><tbody>{items.map(p=><tr key={p.id} style={{borderTop:"1px solid #dce2ef"}}><td style={{padding:12}}><b>{p.full_name||"Unnamed"}</b><br/><small>{p.username?"@"+p.username:p.id}</small></td><td>{p.is_public?"Public":"Private"}</td><td>{p.website?<a href={p.website} target="_blank" rel="ugc nofollow noopener noreferrer">Open ↗</a>:"—"}</td><td>{p.updated_at?new Date(p.updated_at).toLocaleDateString():"—"}</td><td>{p.is_public&&p.username?<Link href={"/"+encodeURIComponent(p.username)} target="_blank">View ↗</Link>:"—"}</td><td><button disabled={busy===p.id||!p.username} onClick={()=>void setPublic(p,!p.is_public)}>{busy===p.id?"Saving…":p.is_public?"Unpublish":"Approve & publish"}</button>{!p.username&&<small style={{display:"block"}}>Username required</small>}</td></tr>)}</tbody></table></div></>}
 </section></div></main>;
}
