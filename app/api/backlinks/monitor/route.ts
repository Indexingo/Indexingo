import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getClient(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token) throw new Error("Sign in to manage backlink monitoring.");
  if (!url || !key) throw new Error("Monitoring database is not configured.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + token } }
  });
}

function validPublicUrl(value: unknown, label: string) {
  if (typeof value !== "string" || value.length > 2048) throw new Error(label + " must be a valid URL.");
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw new Error(label + " must be a valid URL."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error(label + " must use HTTP or HTTPS and cannot contain credentials.");
  }
  if (["localhost", "127.0.0.1", "::1"].includes(url.hostname) || url.hostname.endsWith(".local")) {
    throw new Error(label + " must be publicly reachable.");
  }
  return url.toString();
}

async function authenticatedClient(request: NextRequest) {
  const client = getClient(request);
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.slice(7);
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new Error("Your session is invalid or expired. Please sign in again.");
  return { client, userId: data.user.id };
}

export async function GET(request: NextRequest) {
  try {
    const { client } = await authenticatedClient(request);
    const { data, error } = await client.from("backlink_monitors")
      .select("id,source_url,target_url,anchor_text,is_active,last_checked_at,next_check_at,last_result,last_error,created_at")
      .order("created_at", { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    return NextResponse.json({ monitors: data || [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load monitors." }, { status: 401 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { client, userId } = await authenticatedClient(request);
    const body = await request.json();
    const sourceUrl = validPublicUrl(body.sourceUrl, "Backlink page");
    const targetUrl = validPublicUrl(body.targetUrl, "Destination URL");
    const anchorText = typeof body.anchorText === "string" ? body.anchorText.slice(0, 500) : null;

    const { data, error } = await client.from("backlink_monitors").insert({
      user_id: userId,
      source_url: sourceUrl,
      target_url: targetUrl,
      anchor_text: anchorText,
      is_active: true,
      next_check_at: new Date().toISOString()
    }).select("id,source_url,target_url,anchor_text,is_active,last_checked_at,next_check_at,last_result,last_error,created_at").single();
    if (error) {
      if (error.code === "23505") return NextResponse.json({ error: "This backlink is already being monitored." }, { status: 409 });
      throw new Error(error.message);
    }
    return NextResponse.json({ monitor: data }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save backlink monitor." }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { client, userId } = await authenticatedClient(request);
    const body = await request.json();
    if (typeof body.id !== "string") return NextResponse.json({ error: "Monitor ID is required." }, { status: 400 });

    const { data: monitor, error: loadError } = await client.from("backlink_monitors")
      .select("id,source_url,target_url").eq("id", body.id).eq("user_id", userId).single();
    if (loadError || !monitor) return NextResponse.json({ error: "Backlink monitor not found." }, { status: 404 });

    if (body.action === "toggle") {
      const { data, error } = await client.from("backlink_monitors")
        .update({ is_active: Boolean(body.isActive), updated_at: new Date().toISOString() })
        .eq("id", body.id).eq("user_id", userId)
        .select("id,is_active").single();
      if (error) throw new Error(error.message);
      return NextResponse.json({ monitor: data });
    }

    if (body.action !== "recheck") return NextResponse.json({ error: "Unsupported monitor action." }, { status: 400 });

    const auditResponse = await fetch(new URL("/api/audit", request.url), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: monitor.source_url, targetUrl: monitor.target_url }),
      signal: AbortSignal.timeout(25000),
      cache: "no-store"
    });
    const result = await auditResponse.json();
    const checkedAt = new Date().toISOString();
    const nextCheckAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { error: updateError } = await client.from("backlink_monitors").update({
      last_checked_at: checkedAt,
      next_check_at: nextCheckAt,
      last_result: auditResponse.ok ? result : {},
      last_error: auditResponse.ok ? null : (result.error || "Backlink recheck failed").toString().slice(0, 500),
      updated_at: checkedAt
    }).eq("id", body.id).eq("user_id", userId);
    if (updateError) throw new Error(updateError.message);
    if (!auditResponse.ok) return NextResponse.json({ error: result.error || "Backlink recheck failed." }, { status: 502 });
    return NextResponse.json({ result, checkedAt, nextCheckAt });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Backlink action failed." }, { status: 400 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { client, userId } = await authenticatedClient(request);
    const body = await request.json();
    if (typeof body.id !== "string") return NextResponse.json({ error: "Monitor ID is required." }, { status: 400 });
    const { error } = await client.from("backlink_monitors").delete().eq("id", body.id).eq("user_id", userId);
    if (error) throw new Error(error.message);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not delete monitor." }, { status: 400 });
  }
}
