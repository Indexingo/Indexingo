import { NextRequest, NextResponse } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";

export const runtime = "nodejs";
export const maxDuration = 30;

function privateIp(ip: string) {
  if (net.isIPv4(ip)) {
    const p = ip.split(".").map(Number);
    return p[0] === 10 || p[0] === 127 || p[0] === 0 ||
      (p[0] === 169 && p[1] === 254) ||
      (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && (p[1] === 168 || p[1] === 0 || p[1] === 2)) ||
      (p[0] === 100 && p[1] >= 64 && p[1] <= 127) ||
      (p[0] === 198 && (p[1] === 18 || p[1] === 19 || p[1] === 51)) ||
      (p[0] === 203 && p[1] === 0 && p[2] === 113) || p[0] >= 224;
  }
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    if (x.startsWith("::ffff:")) {
      const mapped = x.slice(7);
      if (net.isIPv4(mapped)) return privateIp(mapped);
    }
    return x === "::1" || x === "::" || x.startsWith("fc") ||
      x.startsWith("fd") || x.startsWith("fe80:") ||
      x.startsWith("ff") || x.startsWith("2001:db8:");
  }
  return true;
}

async function safeUrl(raw: string) {
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error("Invalid URL"); }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Only HTTP and HTTPS URLs are supported");
  if (url.username || url.password) throw new Error("URLs containing credentials are not allowed");
  if (url.port && !((url.protocol === "http:" && url.port === "80") || (url.protocol === "https:" && url.port === "443"))) {
    throw new Error("Only standard HTTP and HTTPS ports are supported");
  }
  if (url.toString().length > 2048) throw new Error("URL is too long");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) throw new Error("Local hosts are not allowed");
  if (net.isIP(host)) {
    if (privateIp(host)) throw new Error("Private IP addresses are not allowed");
  } else {
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some((record) => privateIp(record.address))) {
      throw new Error("Host resolves to a private or restricted address");
    }
  }
  return url;
}

async function readHtmlLimited(response: Response, maxBytes = 1_500_000) {
  const declaredLength = Number(response.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) {
    await response.body?.cancel();
    throw new Error("HTML response is larger than the 1.5 MB audit limit");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let output = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("HTML response exceeded the 1.5 MB audit limit");
      }
      output += decoder.decode(value, { stream: true });
    }
    output += decoder.decode();
    return output;
  } finally {
    reader.releaseLock();
  }
}

function getMeta(html: string, name: string) {
  const first = new RegExp('<meta[^>]+(?:name|property)="' + name + '"[^>]+content="([^"]*)"[^>]*>', "i");
  const second = new RegExp('<meta[^>]+content="([^"]*)"[^>]+(?:name|property)="' + name + '"[^>]*>', "i");
  return html.match(first)?.[1] || html.match(second)?.[1] || "";
}

function extract(html: string, tag: string) {
  const pattern = new RegExp("<" + tag + "\\b[^>]*>([\\s\\S]*?)<\\/" + tag + ">", "i");
  return html.match(pattern)?.[1]?.replace(/<[^>]*>/g, "").trim().slice(0, 300) || "";
}

export async function POST(req: NextRequest) {
  try {
    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > 8192) return NextResponse.json({ error: "Request is too large." }, { status: 413 });
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    if (typeof body.url !== "string") return NextResponse.json({ error: "URL is required" }, { status: 400 });
    const original = await safeUrl(body.url);
    if (typeof body.targetUrl !== "string" || !body.targetUrl.trim()) {
      return NextResponse.json({ error: "Destination URL is required to verify backlinks. Enter the website or page you expect each publisher URL to link to." }, { status: 400 });
    }
    const target = await safeUrl(body.targetUrl.trim());
    let current = original;
    let response: Response | null = null;

    for (let hop = 0; hop <= 5; hop++) {
      response = await fetch(current.toString(), {
        redirect: "manual",
        signal: AbortSignal.timeout(18000),
        headers: { "User-Agent": "GREY-IndexPilot-Audit/1.0" }
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get("location");
      if (!location) break;
      if (hop === 5) throw new Error("Too many redirects");
      current = await safeUrl(new URL(location, current).toString());
    }

    if (!response) throw new Error("No response received");
    const contentType = response.headers.get("content-type") || "";
    const xRobots = response.headers.get("x-robots-tag") || "";
    const html = response.status < 400 && contentType.toLowerCase().includes("text/html") ? await readHtmlLimited(response) : "";
    const robotsMeta = getMeta(html, "robots") || getMeta(html, "googlebot");
    const canonical = html.match(/<link[^>]+rel=["'][^"']*canonical[^"']*["'][^>]+href=["']([^"']+)["']/i)?.[1] ||
      html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*canonical/i)?.[1] || "";
    let robotsTxt = "unknown";
    try {
      const robotsUrl = await safeUrl(new URL("/robots.txt", original.origin).toString());
      const robotsResponse = await fetch(robotsUrl.toString(), { signal: AbortSignal.timeout(7000), redirect: "error" });
      robotsTxt = robotsResponse.ok ? "available" : robotsResponse.status === 404 ? "not_found" : "http_" + robotsResponse.status;
    } catch { robotsTxt = "unreachable"; }
    const noindex = /noindex/i.test(robotsMeta) || /noindex/i.test(xRobots);
    let backlink = {
      checked: false, found: false, href: "", anchorText: "", rel: "",
      linkType: "not_checked", status: "not_checked"
    };
    if (response.status >= 400) {
      backlink = { ...backlink, status: response.status === 403 ? "blocked" : response.status === 404 ? "not_found" : "source_unavailable", linkType: "blocked" };
    } else if (!contentType.toLowerCase().includes("text/html")) {
      backlink = { ...backlink, status: "unsupported_content", linkType: "unsupported" };
    } else {
      const normalizeHost = (host: string) => host.toLowerCase().replace(/^www\./, "");
      const normalizePath = (path: string) => {
        let decoded = path;
        try { decoded = decodeURIComponent(path); } catch {}
        return decoded.replace(/\/{2,}/g, "/").replace(/\/$/, "") || "/";
      };
      const anchors = Array.from(html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi));
      let matchFound = false;
      for (const match of anchors) {
        const attrs = match[1] || "";
        const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        if (!hrefMatch) continue;
        const rawHref = (hrefMatch[1] || hrefMatch[2] || hrefMatch[3] || "")
          .replace(/&amp;/gi, "&").replace(/&#x2f;/gi, "/").replace(/\\\//g, "/");
        let resolved: URL;
        try { resolved = new URL(rawHref, current); } catch { continue; }
        if (!["http:", "https:"].includes(resolved.protocol)) continue;
        if (normalizeHost(resolved.hostname) !== normalizeHost(target.hostname)) continue;
        if (normalizePath(resolved.pathname) !== normalizePath(target.pathname)) continue;
        const relMatch = attrs.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        const rel = (relMatch?.[1] || relMatch?.[2] || relMatch?.[3] || "").toLowerCase().trim();
        const relTokens = rel.split(/\s+/).filter(Boolean);
        const anchorText = (match[2] || "").replace(/<[^>]*>/g, " ")
          .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim().slice(0, 300);
        const linkType = relTokens.includes("sponsored") ? "sponsored" : relTokens.includes("ugc") ? "ugc" : relTokens.includes("nofollow") ? "nofollow" : "follow";
        backlink = { checked: true, found: true, href: resolved.toString(), anchorText, rel, linkType, status: "found" };
        matchFound = true;
        break;
      }
      if (!matchFound) backlink = { ...backlink, checked: true, status: "missing", linkType: "missing" };
    }
    const redirected = current.toString() !== original.toString();
    const issue = response.status >= 400 ? "HTTP " + response.status :
      noindex ? "Noindex directive detected" :
      redirected ? "Redirected to a different URL" :
      !contentType.includes("text/html") ? "Non-HTML response" : "No obvious blocking directive detected";

    return NextResponse.json({
      requestedUrl: body.url, finalUrl: current.toString(), httpStatus: response.status,
      contentType, redirect: redirected, title: extract(html, "title"),
      metaDescription: getMeta(html, "description"), h1: extract(html, "h1"),
      canonical, robotsMeta, xRobots, robotsTxt, noindex, backlink: {
        ...backlink,
        targetUrl: target.toString(),
        renderingMode: "static_html",
        renderingNote: "This check inspects the publisher HTML returned by the server. Links inserted later by JavaScript may not appear in this result."
      },
      indexStatus: "unverified", issue, auditedAt: new Date().toISOString()
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Audit failed" }, { status: 422 });
  }
}
