import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

type Monitor = {
  id: string;
  source_url: string;
  target_url: string;
};

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") || "";
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: "Monitoring database credentials are not configured." }, { status: 503 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const now = new Date().toISOString();
  const { data: monitors, error } = await supabase
    .from("backlink_monitors")
    .select("id,source_url,target_url")
    .eq("is_active", true)
    .lte("next_check_at", now)
    .order("next_check_at", { ascending: true })
    .limit(20);

  if (error) return NextResponse.json({ error: "Could not load due backlink checks." }, { status: 500 });
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
  if (!baseUrl) return NextResponse.json({ error: "NEXT_PUBLIC_SITE_URL is not configured." }, { status: 503 });

  let completed = 0;
  let failed = 0;
  const queue = (monitors || []) as Monitor[];
  const workers = Array.from({ length: Math.min(10, queue.length) }, async () => {
    while (queue.length) {
      const item = queue.shift();
      if (!item) return;
      let lastResult: Record<string, unknown> = {};
      let lastError: string | null = null;
      try {
        const response = await fetch(`${baseUrl}/api/audit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: item.source_url, targetUrl: item.target_url }),
          signal: AbortSignal.timeout(45000)
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Audit returned HTTP ${response.status}`);
        lastResult = data as Record<string, unknown>;
        completed += 1;
      } catch (caught) {
        lastError = caught instanceof Error ? caught.message.slice(0, 500) : "Recheck failed";
        failed += 1;
      }

      const checkedAt = new Date().toISOString();
      const { error: updateError } = await supabase.from("backlink_monitors").update({
        last_checked_at: checkedAt,
        next_check_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        last_result: lastResult,
        last_error: lastError,
        updated_at: checkedAt
      }).eq("id", item.id);
      if (updateError) failed += 1;
    }
  });

  await Promise.all(workers);
  return NextResponse.json({
    due: monitors?.length || 0,
    completed,
    failed,
    remainingBatchLimit: 20,
    checkedAt: new Date().toISOString()
  });
}
