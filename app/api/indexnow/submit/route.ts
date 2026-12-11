import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import dns from "node:dns/promises";
import net from "node:net";

export const runtime = "nodejs";
export const maxDuration = 20;

function isPrivateIp(ip: string) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  if (net.isIPv6(ip)) {
    const value = ip.toLowerCase();
    return value === "::" || value === "::1" || value.startsWith("fc") ||
      value.startsWith("fd") || value.startsWith("fe80:") ||
      value.startsWith("::ffff:") || value.startsWith("2001:db8:");
  }
  return true;
}

async function assertPublicHost(hostname: string) {
  const host = hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || net.isIP(host)) {
    throw new Error("A public domain name is required for IndexNow verification.");
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((record) => isPrivateIp(record.address))) {
    throw new Error("The domain resolves to a private or restricted address.");
  }
}

export async function POST(request: NextRequest) {
  let supabase: ReturnType<typeof createClient> | null = null;
  let batchId: string | null = null;

  try {
    const authorization = request.headers.get("authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Sign in to submit URLs. Your daily quota is linked to your account." }, { status: 401 });

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) return NextResponse.json({ error: "Submission service is not configured." }, { status: 503 });

    supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: "Bearer " + token } }
    });
    const rpc = supabase.rpc.bind(supabase) as unknown as (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) return NextResponse.json({ error: "Your session is invalid or expired. Please sign in again." }, { status: 401 });

    const length = Number(request.headers.get("content-length") || 0);
    if (length > 50000) return NextResponse.json({ error: "Request is too large." }, { status: 413 });

    const body = await request.json();
    const key = typeof body.key === "string" ? body.key.trim() : "";
    const incoming = Array.isArray(body.urls) ? body.urls : [];
    if (!/^[a-f0-9]{8,128}$/i.test(key)) {
      return NextResponse.json({ error: "Enter a valid 8–128 character hexadecimal IndexNow key." }, { status: 400 });
    }
    if (!incoming.length || incoming.length > 100) {
      return NextResponse.json({ error: "Submit between 1 and 100 URLs per day from this workspace." }, { status: 400 });
    }

    const parsed: URL[] = incoming.map((value: unknown): URL => {
      if (typeof value !== "string") throw new Error("Every URL must be a text URL.");
      const url = new URL(value.trim());
      if (url.protocol !== "https:" || url.username || url.password || url.port) {
        throw new Error("Only public HTTPS URLs on standard ports are supported.");
      }
      return url;
    });
    const unique = Array.from(new Map<string, URL>(parsed.map((url: URL) => [url.toString(), url] as const)).values());
    if (unique.length !== parsed.length) {
      return NextResponse.json({ error: "Remove duplicate URLs before submitting." }, { status: 400 });
    }

    const host = unique[0].hostname.toLowerCase();
    if (unique.some((url) => url.hostname.toLowerCase() !== host)) {
      return NextResponse.json({ error: "Submit one verified host per batch. Split URLs from different domains into separate batches." }, { status: 400 });
    }
    await assertPublicHost(host);

    const keyLocation = `https://${host}/${key}.txt`;
    const keyResponse = await fetch(keyLocation, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": "Indexingo-IndexNow-Verification/1.0", Accept: "text/plain" }
    });
    if (!keyResponse.ok) {
      return NextResponse.json({
        error: `Could not verify the key file (HTTP ${keyResponse.status}). Upload a plain-text file named ${key}.txt to the root of https://${host}/ and try again.`
      }, { status: 400 });
    }
    const keyText = (await keyResponse.text()).trim();
    if (keyText !== key) {
      return NextResponse.json({ error: "The key file content does not exactly match the supplied key." }, { status: 400 });
    }

    const { data: reservedId, error: reserveError } = await rpc("reserve_indexnow_batch", {
      p_host: host,
      p_url_count: unique.length
    });
    if (reserveError || !reservedId) {
      const message = reserveError?.message || "Unable to reserve the daily submission quota.";
      const status = /limit reached/i.test(message) ? 429 : 400;
      return NextResponse.json({ error: message }, { status });
    }
    batchId = String(reservedId);

    const indexNowResponse = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8", Accept: "application/json" },
      body: JSON.stringify({ host, key, keyLocation, urlList: unique.map((url) => url.toString()) }),
      signal: AbortSignal.timeout(12000),
      cache: "no-store"
    });
    const responseText = (await indexNowResponse.text()).slice(0, 500);
    const accepted = indexNowResponse.status === 200 || indexNowResponse.status === 202;
    const { error: finishError } = await rpc("finish_indexnow_batch", {
      p_batch_id: batchId,
      p_status: accepted ? "accepted" : "failed",
      p_response_code: indexNowResponse.status,
      p_response_message: responseText || (accepted ? "IndexNow accepted the notification." : "IndexNow rejected the notification.")
    });
    if (finishError) {
      return NextResponse.json({ error: "The search engine response was received, but Indexingo could not save the submission record. Please check your submission history." }, { status: 502 });
    }
    if (!accepted) {
      return NextResponse.json({ error: `IndexNow returned HTTP ${indexNowResponse.status}. ${responseText || "The notification was not accepted."}` }, { status: 502 });
    }

    return NextResponse.json({
      accepted: true,
      engine: "IndexNow",
      host,
      submitted: unique.length,
      dailyLimit: 100,
      message: "IndexNow accepted the URL notification. This confirms receipt only; it does not confirm crawling or indexing."
    });
  } catch (error) {
    if (batchId && supabase) {
      const rpc = supabase.rpc.bind(supabase) as unknown as (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
      await rpc("finish_indexnow_batch", {
        p_batch_id: batchId,
        p_status: "failed",
        p_response_code: 0,
        p_response_message: error instanceof Error ? error.message : "Submission failed"
      }).catch(() => undefined);
    }
    return NextResponse.json({
      error: error instanceof Error ? error.message : "IndexNow submission failed."
    }, { status: 422 });
  }
}
