import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Sign in to view your IndexNow allowance." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.json({ error: "Usage service is not configured." }, { status: 503 });

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: "Bearer " + token } }
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });

  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("indexnow_submission_batches")
    .select("url_count,status")
    .eq("user_id", authData.user.id)
    .gte("created_at", dayStart.toISOString())
    .neq("status", "failed");

  if (error) return NextResponse.json({ error: "Could not load your daily IndexNow usage." }, { status: 500 });

  const used = (data || []).reduce((total, batch) => total + Number(batch.url_count || 0), 0);
  return NextResponse.json({ dailyLimit: 100, used, remaining: Math.max(0, 100 - used) });
}
