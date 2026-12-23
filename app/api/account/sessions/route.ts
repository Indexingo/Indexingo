import { NextRequest, NextResponse } from "next/server";
import { createRequestSupabaseClient } from "@/lib/supabase/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function currentSessionId(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { session_id?: unknown };
    return typeof claims.session_id === "string" && /^[0-9a-f-]{36}$/i.test(claims.session_id)
      ? claims.session_id
      : null;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) {
    return NextResponse.json({ error: auth.error || "Sign-in required." }, { status: auth.status || 401 });
  }
  const { data, error } = await auth.client
    .from("account_sessions")
    .select("session_id,user_agent,first_seen_at,last_seen_at,ended_at")
    .eq("user_id", auth.user.id)
    .order("last_seen_at", { ascending: false })
    .limit(25);

  if (error) {
    return NextResponse.json({ error: "Recent session history could not be loaded." }, { status: 503 });
  }

  const activeSessionId = currentSessionId(auth.token);
  const sessions = (data || []).map((session) => ({
    ...session,
    isCurrent: session.session_id === activeSessionId,
  }));

  return NextResponse.json(
    { sessions },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function POST(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) {
    return NextResponse.json({ error: auth.error || "Sign-in required." }, { status: auth.status || 401 });
  }
  if (!currentSessionId(auth.token)) {
    return NextResponse.json({ error: "The current session could not be identified. Sign in again." }, { status: 401 });
  }

  const userAgent = (request.headers.get("user-agent") || "Unknown browser").slice(0, 512);
  const now = new Date().toISOString();
  const { error } = await auth.client.from("account_sessions").upsert(
    { user_agent: userAgent, last_seen_at: now },
    { onConflict: "session_id" }
  );

  if (error) {
    return NextResponse.json({ error: "This session could not be recorded." }, { status: 503 });
  }
  return NextResponse.json({ recorded: true }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) {
    return NextResponse.json({ error: auth.error || "Sign-in required." }, { status: auth.status || 401 });
  }
  const { error } = await auth.client
    .from("account_sessions")
    .update({ ended_at: new Date().toISOString() })
    .eq("user_id", auth.user.id)
    .is("ended_at", null);

  if (error) {
    return NextResponse.json({ error: "Session history could not be updated." }, { status: 503 });
  }
  return NextResponse.json({ updated: true }, { headers: { "Cache-Control": "no-store" } });
}
