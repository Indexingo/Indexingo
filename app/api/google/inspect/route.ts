import { NextRequest, NextResponse } from "next/server";
import { getSearchConsoleSites, googleApi } from "@/lib/gsc";

export const runtime = "nodejs";

function belongsToProperty(inspectionUrl: URL, property: string) {
  if (property.startsWith("sc-domain:")) {
    const domain = property.slice("sc-domain:".length).toLowerCase().replace(/^\*\./, "");
    const host = inspectionUrl.hostname.toLowerCase();
    return host === domain || host.endsWith("." + domain);
  }

  try {
    const prefix = new URL(property);
    if (!["http:", "https:"].includes(prefix.protocol)) return false;
    if (inspectionUrl.origin !== prefix.origin) return false;
    const normalizedPath = prefix.pathname.endsWith("/")
      ? prefix.pathname
      : prefix.pathname + "/";
    return inspectionUrl.pathname === prefix.pathname ||
      inspectionUrl.pathname.startsWith(normalizedPath);
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  try {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 8192) {
      return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    }

    const body = await request.json();
    const inspectionUrl = typeof body.url === "string" ? body.url.trim() : "";
    const siteUrl = typeof body.siteUrl === "string" ? body.siteUrl.trim() : "";

    let parsed: URL;
    try {
      parsed = new URL(inspectionUrl);
    } catch {
      return NextResponse.json({ error: "Enter a valid URL to inspect." }, { status: 400 });
    }

    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
      return NextResponse.json({ error: "Only HTTP or HTTPS URLs can be inspected." }, { status: 400 });
    }
    if (!siteUrl) {
      return NextResponse.json({ error: "Select a Search Console property." }, { status: 400 });
    }

    const sites = await getSearchConsoleSites();
    if (!sites.some((site) => site.siteUrl === siteUrl)) {
      return NextResponse.json({ error: "This property is not available in the connected Google account." }, { status: 403 });
    }

    if (!belongsToProperty(parsed, siteUrl)) {
      return NextResponse.json({
        error: "The URL does not belong to the selected Search Console property. Choose the matching property before inspecting it."
      }, { status: 400 });
    }

    const data = await googleApi("/v1/urlInspection/index:inspect", {
      method: "POST",
      body: JSON.stringify({ inspectionUrl, siteUrl, languageCode: "en-US" })
    });

    return NextResponse.json({
      result: data.inspectionResult || {},
      inspectedUrl: inspectionUrl,
      siteUrl
    });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Google URL inspection failed."
    }, { status: 502 });
  }
}
