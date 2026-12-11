import { NextRequest, NextResponse } from "next/server";
import { createRequestSupabaseClient } from "@/lib/supabase/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function requireAdmin(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) return { response: NextResponse.json({ error: auth.error }, { status: auth.status || 401 }), auth: null };
  const { data, error } = await auth.client.rpc("is_indexingo_owner_or_admin");
  if (error || data !== true) return { response: NextResponse.json({ error: "Owner or administrator access required." }, { status: error ? 503 : 403 }), auth: null };
  return { response: null, auth };
}

export async function GET(request: NextRequest) {
  const gate = await requireAdmin(request);
  if (gate.response) return gate.response;
  if (!gate.auth) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const { data, error } = await gate.auth.client!.rpc("admin_list_site_settings");
  if (error) return NextResponse.json({ error: "Could not load platform settings: " + error.message }, { status: 500 });
  return NextResponse.json({ settings: data || [] }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function PUT(request: NextRequest) {
  const gate = await requireAdmin(request);
  if (gate.response || !gate.auth) return gate.response;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = body as { key?: unknown; value?: unknown };
  if (typeof input.key !== "string" || !/^[a-z][a-z0-9_.-]{1,79}$/.test(input.key) || input.value === undefined) {
    return NextResponse.json({ error: "Provide a valid setting key and value." }, { status: 400 });
  }
  const { data, error } = await gate.auth.client!.rpc("admin_upsert_site_setting", { p_key: input.key, p_value: input.value });
  if (error) return NextResponse.json({ error: error.message || "Could not save platform setting." }, { status: 400 });
  return NextResponse.json({ setting: data });
}

export async function DELETE(request: NextRequest) {
  const gate = await requireAdmin(request);
  if (gate.response || !gate.auth) return gate.response;
  const key = request.nextUrl.searchParams.get("key") || "";
  if (!/^[a-z][a-z0-9_.-]{1,79}$/.test(key)) return NextResponse.json({ error: "A valid setting key is required." }, { status: 400 });
  const { data, error } = await gate.auth.client!.rpc("admin_delete_site_setting", { p_key: key });
  if (error) return NextResponse.json({ error: error.message || "Could not delete platform setting." }, { status: 400 });
  return NextResponse.json({ success: Boolean(data) });
}
