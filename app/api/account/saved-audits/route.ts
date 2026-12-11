import { NextRequest, NextResponse } from "next/server";
import { createRequestSupabaseClient } from "@/lib/supabase/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
  const { data, error } = await auth.client.from("saved_audits")
    .select("id,title,created_at,audit_run_id,audit_runs(id,audit_type,status,total_urls,completed_urls,summary,started_at,completed_at,created_at)")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Could not load saved audits." }, { status: 500 });
  return NextResponse.json({ savedAudits: data || [] }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function POST(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = body as { auditRunId?: unknown; title?: unknown };
  if (typeof input.auditRunId !== "string" || !/^[0-9a-f-]{36}$/i.test(input.auditRunId)) return NextResponse.json({ error: "A valid auditRunId is required." }, { status: 400 });
  const title = typeof input.title === "string" ? input.title.trim().slice(0, 160) : "Saved audit";
  if (!title) return NextResponse.json({ error: "A title is required." }, { status: 400 });
  const { data, error } = await auth.client.from("saved_audits")
    .insert({ user_id: auth.user.id, audit_run_id: input.auditRunId, title })
    .select("id,title,created_at,audit_run_id").single();
  if (error) return NextResponse.json({ error: "Could not save this audit. Confirm it belongs to your account and is not already saved." }, { status: 400 });
  return NextResponse.json({ savedAudit: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = body as { id?: unknown; title?: unknown };
  const title = typeof input.title === "string" ? input.title.trim().slice(0, 160) : "";
  if (typeof input.id !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id) || !title) return NextResponse.json({ error: "Provide a valid saved audit id and title." }, { status: 400 });
  const { data, error } = await auth.client.from("saved_audits").update({ title }).eq("id", input.id).select("id,title,created_at,audit_run_id").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Could not update saved audit." }, { status: 400 });
  return NextResponse.json({ savedAudit: data });
}

export async function DELETE(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
  const id = request.nextUrl.searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "A valid saved audit id is required." }, { status: 400 });
  const { error } = await auth.client.from("saved_audits").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Could not remove saved audit." }, { status: 400 });
  return NextResponse.json({ success: true });
}
