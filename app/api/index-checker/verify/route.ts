import { NextRequest, NextResponse } from "next/server";
import { getSearchConsoleSites, googleApi } from "@/lib/gsc";

export const runtime = "nodejs";
export const maxDuration = 60;

type Mode = "google_search" | "search_console";

function normalizeUrl(value: string) {
  const url = new URL(value);
  url.hash = "";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  if ((url.protocol === "https:" && url.port === "443") || (url.protocol === "http:" && url.port === "80")) url.port = "";
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
  return url.origin + url.pathname + url.search;
}

function belongsToProperty(inspectionUrl: URL, property: string) {
  if (property.startsWith("sc-domain:")) {
    const domain = property.slice("sc-domain:".length).toLowerCase().replace(/^\*\./, "");
    const host = inspectionUrl.hostname.toLowerCase();
    return host === domain || host.endsWith("." + domain);
  }
  try {
    const prefix = new URL(property);
    if (inspectionUrl.origin !== prefix.origin) return false;
    const path = prefix.pathname.endsWith("/") ? prefix.pathname : prefix.pathname + "/";
    return inspectionUrl.pathname === prefix.pathname || inspectionUrl.pathname.startsWith(path);
  } catch { return false; }
}

function row(url: string, mode: Mode, status: "indexed" | "not_indexed" | "not_confirmed" | "error", detail: string, extra: Record<string, unknown> = {}) {
  return { url, status, source: mode === "search_console" ? "search_console" : "google_search", checkedAt: new Date().toISOString(), detail, ...extra };
}

async function inspectOwnedUrl(url: string, siteUrl: string) {
  const data = await googleApi("/v1/urlInspection/index:inspect", {
    method: "POST",
    body: JSON.stringify({ inspectionUrl: url, siteUrl, languageCode: "en-US" })
  });
  const result = data.inspectionResult?.indexStatusResult || {};
  const verdict = String(result.verdict || "").toUpperCase();
  const coverage = String(result.coverageState || "");
  let status: "indexed" | "not_indexed" | "not_confirmed" = "not_confirmed";
  if (verdict === "PASS" || /indexed/i.test(coverage) && !/not indexed|excluded/i.test(coverage)) status = "indexed";
  else if (verdict === "FAIL" && /(not indexed|excluded|blocked|noindex|not found)/i.test(coverage)) status = "not_indexed";
  return row(url, "search_console", status, coverage || result.indexingState || "Google returned an inspection result.", {
    verdict: result.verdict || "",
    lastCrawlTime: result.lastCrawlTime || "",
    googleCanonical: result.googleCanonical || ""
  });
}

async function inspectGoogleSearch(url: string) {
  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) return row(url, "google_search", "not_confirmed", "SERP provider is not configured. Add SERPAPI_API_KEY to the server environment to enable Google Search result checks.");
  const parsed = new URL(url);
  const query = "site:" + parsed.hostname + parsed.pathname;
  const endpoint = new URL("https://serpapi.com/search.json");
  endpoint.searchParams.set("engine", "google");
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("api_key", apiKey);
  endpoint.searchParams.set("hl", "en");
  endpoint.searchParams.set("gl", "in");
  const response = await fetch(endpoint.toString(), { cache: "no-store", signal: AbortSignal.timeout(20000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) throw new Error(data.error || "Google Search provider request failed (" + response.status + ").");
  const organic = Array.isArray(data.organic_results) ? data.organic_results : [];
  const wanted = normalizeUrl(url);
  const match = organic.find((item: { link?: string }) => {
    if (!item.link) return false;
    try { return normalizeUrl(item.link) === wanted; } catch { return false; }
  });
  return match
    ? row(url, "google_search", "indexed", "Exact URL found in returned Google organic results.", { matchedUrl: match.link })
    : row(url, "google_search", "not_confirmed", organic.length ? "No exact URL match in the returned results. This does not prove the URL is absent from Google's index." : "No organic results were returned. This does not prove the URL is absent from Google's index.");
}

export async function POST(request: NextRequest) {
  try {
    const length = Number(request.headers.get("content-length") || 0);
    if (length > 128 * 1024) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    const mode = body.mode as Mode;
    if (mode !== "google_search" && mode !== "search_console") return NextResponse.json({ error: "Unsupported verification mode." }, { status: 400 });
    if (!Array.isArray(body.urls) || body.urls.length < 1 || body.urls.length > 100 || body.urls.some((url: unknown) => typeof url !== "string")) {
      return NextResponse.json({ error: "Submit between 1 and 100 URLs per batch." }, { status: 400 });
    }
    const urls = Array.from(new Set((body.urls as string[]).map((value) => value.trim())));
    for (const value of urls) {
      let parsed: URL;
      try { parsed = new URL(value); } catch { return NextResponse.json({ error: "Invalid URL: " + value }, { status: 400 }); }
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password || value.length > 2048) {
        return NextResponse.json({ error: "Only valid public HTTP/HTTPS URLs are supported." }, { status: 400 });
      }
    }

    if (mode === "search_console") {
      const siteUrl = typeof body.siteUrl === "string" ? body.siteUrl : "";
      if (!siteUrl) return NextResponse.json({ error: "Select a Search Console property." }, { status: 400 });
      const sites = await getSearchConsoleSites();
      if (!sites.some((site) => site.siteUrl === siteUrl)) return NextResponse.json({ error: "This property is not available in the connected Google account." }, { status: 403 });
      const outside = urls.find((value) => !belongsToProperty(new URL(value), siteUrl));
      if (outside) return NextResponse.json({ error: "URL is outside the selected Search Console property: " + outside }, { status: 400 });
    }

    const results = [];
    for (let index = 0; index < urls.length; index += 3) {
      const chunk = urls.slice(index, index + 3);
      const checked = await Promise.all(chunk.map(async (url) => {
        try {
          return mode === "search_console"
            ? await inspectOwnedUrl(url, body.siteUrl as string)
            : await inspectGoogleSearch(url);
        } catch (error) {
          return row(url, mode, "error", error instanceof Error ? error.message : "Verification failed.");
        }
      }));
      results.push(...checked);
    }
    return NextResponse.json({ results, count: results.length, mode });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Index verification failed." }, { status: 502 });
  }
}
