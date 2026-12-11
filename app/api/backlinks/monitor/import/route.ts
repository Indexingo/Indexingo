import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getAuthenticatedClient(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token) throw new Error("Sign in to import backlink monitors.");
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

export async function POST(request: NextRequest) {
  try {
    const client = getAuthenticatedClient(request);
    const authorization = request.headers.get("authorization") || "";
    const token = authorization.slice(7);
    const { data: authData, error: authError } = await client.auth.getUser(token);
    if (authError || !authData.user) {
      return NextResponse.json({ error: "Your session is invalid or expired. Please sign in again." }, { status: 401 });
    }

    const body = await request.json();
    if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 500) {
      return NextResponse.json({ error: "Send between 1 and 500 backlink rows per import batch." }, { status: 400 });
    }

    const rows = body.items.map((item: { sourceUrl?: unknown; targetUrl?: unknown; anchorText?: unknown }) => ({
      user_id: authData.user.id,
      source_url: validPublicUrl(item.sourceUrl, "Backlink source page"),
      target_url: validPublicUrl(item.targetUrl, "Destination URL"),
      anchor_text: typeof item.anchorText === "string" ? item.anchorText.slice(0, 500) : null,
      is_active: true,
      next_check_at: new Date().toISOString()
    }));

    const { data, error } = await client.from("backlink_monitors")
      .upsert(rows, {
        onConflict: "user_id,source_url,target_url",
        ignoreDuplicates: true
      })
      .select("id");

    if (error) throw new Error(error.message);
    const insertedCount = data?.length || 0;
    return NextResponse.json({
      receivedCount: rows.length,
      insertedCount,
      duplicateCount: rows.length - insertedCount
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Could not import backlink monitors."
    }, { status: 400 });
  }
}
