import { NextRequest, NextResponse } from "next/server";
import { createRequestSupabaseClient } from "@/lib/supabase/request";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
 const auth=await createRequestSupabaseClient(request);
 if(!auth.client||!auth.user)return NextResponse.json({error:auth.error},{status:auth.status||401});
 const {data:admin,error:adminError}=await auth.client.rpc("is_indexingo_admin");
 if(adminError||admin!==true)return NextResponse.json({error:"Administrator access required."},{status:adminError?503:403});
 const {data,error}=await auth.client.from("saved_audits")
  .select("id,user_id,title,created_at,audit_run_id,audit_runs(id,audit_type,status,total_urls,completed_urls,summary,started_at,completed_at,created_at)")
  .order("created_at",{ascending:false}).limit(250);
 if(error)return NextResponse.json({error:"Could not load saved audit history."},{status:500});
 return NextResponse.json({audits:data||[]},{headers:{"Cache-Control":"no-store, max-age=0"}});
}
