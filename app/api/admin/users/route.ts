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
  const { data, error } = await gate.auth.client!.rpc("admin_list_users", { p_limit: 200 });
  if (error) return NextResponse.json({ error: "Could not load users." }, { status: 500 });
  return NextResponse.json({ users: data || [] }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}

export async function PATCH(request: NextRequest) {
  const gate = await requireAdmin(request);
  if (gate.response || !gate.auth) return gate.response;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }); }
  const input = body as { userId?: unknown; role?: unknown; active?: unknown };
  const roles = ["owner", "admin", "moderator", "support", "user"];
  if (typeof input.userId !== "string" || !/^[0-9a-f-]{36}$/i.test(input.userId) ||
      typeof input.role !== "string" || !roles.includes(input.role) ||
      typeof input.active !== "boolean") {
    return NextResponse.json({ error: "Provide a valid userId, role and active flag." }, { status: 400 });
  }
  const { data, error } = await gate.auth.client!.rpc("admin_set_user_role", {
    p_user_id: input.userId,
    p_role: input.role,
    p_active: input.active,
  });
  if (error) return NextResponse.json({ error: error.message || "User role update failed." }, { status: 400 });
  return NextResponse.json({ result: data });
}
