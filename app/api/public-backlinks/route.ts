import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { countWords, getBacklinkType, getBacklinkFormConfig } from "@/lib/backlink-types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Database is not configured.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function adminContext(request: NextRequest) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) throw new Error("Admin sign-in required.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const allow = (process.env.INDEXINGO_ADMIN_EMAILS || "").split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  if (!url || !anon || !allow.length) throw new Error("Admin moderation is not configured. Set INDEXINGO_ADMIN_EMAILS.");
  const auth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await auth.auth.getUser(token);
  if (error || !user?.email || !allow.includes(user.email.toLowerCase())) throw new Error("Administrator access denied.");
  return { admin: createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: "Bearer " + token } } }), email: user.email };
}

function cleanRichHtml(value: unknown) {
  if (typeof value !== "string") return "";
  if (value.length > 70000) throw new Error("Rich content is too large. Please shorten it.");
  const withoutActiveContent = value
    .replace(/<\s*(script|style|iframe|object|embed|form|input|button|meta|link)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|form|input|button|meta|link)\b[^>]*\/?\s*>/gi, "");
  const allowed = new Set(["p","br","strong","b","em","i","u","s","del","mark","sup","sub","h1","h2","h3","h4","h5","h6","ul","ol","li","blockquote","pre","code","a","hr","div","span","table","thead","tbody","tfoot","tr","th","td","caption","img"]);
  return withoutActiveContent.replace(/<\/?([a-z0-9-]+)\b([^>]*)>/gi, (whole, rawTag: string, rawAttrs: string) => {
    const tag = String(rawTag).toLowerCase();
    if (!allowed.has(tag)) return "";
    if (whole.startsWith("</")) return "</" + tag + ">";
    let style = "";
    const styleMatch = String(rawAttrs).match(/\bstyle\s*=\s*(["'])(.*?)\1/i);
    if (styleMatch) {
      const safe: string[] = [];
      for (const declaration of styleMatch[2].split(";")) {
        const [rawName, ...rest] = declaration.split(":");
        const name = rawName?.trim().toLowerCase();
        const val = rest.join(":").trim();
        if (!name || !val || /url\s*\(|expression|javascript|@import|[<>]/i.test(val)) continue;
        const allowedValue =
          (name === "color" || name === "background-color") && /^(#[0-9a-f]{3,8}|[a-z]{3,20}|rgba?\([0-9.,% ]+\))$/i.test(val) ||
          name === "font-size" && /^\d{1,3}(\.\d+)?(px|rem|em|%)$/i.test(val) ||
          name === "font-weight" && /^(normal|bold|[1-9]00)$/i.test(val) ||
          name === "text-align" && /^(left|right|center|justify)$/i.test(val) ||
          name === "font-style" && /^(normal|italic|oblique)$/i.test(val) ||
          name === "text-decoration" && /^(none|underline|line-through)$/i.test(val);
        if (allowedValue) safe.push(name + ":" + val);
      }
      if (safe.length) style = ' style="' + safe.join(";") + '"';
    }
    if (tag === "img") {
      const srcMatch = String(rawAttrs).match(/\bsrc\s*=\s*(["'])(.*?)\1/i);
      const altMatch = String(rawAttrs).match(/\balt\s*=\s*(["'])(.*?)\1/i);
      const titleMatch = String(rawAttrs).match(/\btitle\s*=\s*(["'])(.*?)\1/i);
      const src = srcMatch?.[2]?.trim() || "";
      try {
        const imageUrl = new URL(src);
        if (!["http:", "https:"].includes(imageUrl.protocol) || imageUrl.username || imageUrl.password ||
            ["localhost", "127.0.0.1", "::1"].includes(imageUrl.hostname) || imageUrl.hostname.endsWith(".local")) return "";
        const safeSrc = imageUrl.toString().replace(/&/g, "&amp;").replace(/"/g, "&quot;");
        const safeAlt = (altMatch?.[2] || "").slice(0, 300).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
        const safeTitle = (titleMatch?.[2] || "").slice(0, 200).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
        return '<img src="' + safeSrc + '" alt="' + safeAlt + '"' + (safeTitle ? ' title="' + safeTitle + '"' : "") + ' loading="lazy" decoding="async" referrerpolicy="no-referrer">';
      } catch { return ""; }
    }
    if (tag !== "a") return "<" + tag + style + ">";
    const hrefMatch = String(rawAttrs).match(/\bhref\s*=\s*(["'])(.*?)\1/i);
    const href = hrefMatch?.[2]?.trim() || "";
    if (!/^https?:\/\//i.test(href)) return "<a" + style + ">";
    return '<a href="' + href.replace(/&/g,"&amp;").replace(/"/g,"&quot;") + '" target="_blank" rel="nofollow noopener noreferrer"' + style + '>';
  });
}

function cleanCss(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "";
  if (value.length > 20000) throw new Error("Custom CSS is too large. Please keep it under 20 KB.");
  const lower = value.toLowerCase();
  if (lower.includes("</style") || lower.includes("@import") || lower.includes("@font-face") ||
      lower.includes("url(") || lower.includes("expression(") || lower.includes("javascript:") ||
      lower.includes("behavior:") || lower.includes("-moz-binding") || lower.includes("/*")) {
    throw new Error("Custom CSS contains a blocked rule or external resource.");
  }
  const allowedProperties = new Set([
    "color","background-color","font-size","font-weight","font-style","text-align","text-decoration",
    "font-family","line-height","letter-spacing","margin","margin-top","margin-right","margin-bottom","margin-left",
    "padding","padding-top","padding-right","padding-bottom","padding-left","border","border-color","border-width",
    "border-style","border-radius","max-width","width","display","list-style-type","white-space"
  ]);
  const selectorChars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_ .#,:>+*[]=\"'-";
  const valueChars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#.,%() -_'\"";
  const cleanRules: string[] = [];
  for (const chunk of value.split("}")) {
    const part = chunk.trim();
    if (!part) continue;
    const open = part.indexOf("{");
    if (open < 1 || part.indexOf("{", open + 1) !== -1) throw new Error("Please use simple CSS selector blocks only.");
    const selector = part.slice(0, open).trim();
    const body = part.slice(open + 1).trim();
    if (!selector || selector.length > 160 || Array.from(selector).some(char => !selectorChars.includes(char))) continue;
    const declarations: string[] = [];
    for (const declaration of body.split(";")) {
      const colon = declaration.indexOf(":");
      if (colon < 1) continue;
      const property = declaration.slice(0, colon).trim().toLowerCase();
      const setting = declaration.slice(colon + 1).trim();
      if (!allowedProperties.has(property) || !setting || setting.length > 120) continue;
      if (Array.from(setting).some(char => !valueChars.includes(char))) continue;
      declarations.push(property + ":" + setting);
    }
    if (declarations.length) cleanRules.push(selector + "{" + declarations.join(";") + "}");
  }
  return cleanRules.join("\n");
}

function validUrl(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) throw new Error("Enter a valid public URL.");
  const parsed = new URL(value.trim());
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password ||
      ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname) || parsed.hostname.endsWith(".local")) {
    throw new Error("Only public HTTP or HTTPS URLs are allowed.");
  }
  return parsed.toString();
}

export async function GET(request: NextRequest) {
  try {
    const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (token) {
      try {
        const { admin } = await adminContext(request);
        const { data, error } = await admin.from("public_backlink_submissions")
          .select("id,source_url,target_url,anchor_text,backlink_category,backlink_type,submission_content,attachment_name,attachment_size_bytes,attachment_path,attachment_mime,external_media_url,content_css,submission_data,created_at,status,user_id")
          .order("created_at", { ascending: false }).limit(1000);
        if (error) throw error;
        const listings = await Promise.all((data || []).map(async item => {
          let attachment_url: string | null = null;
          if (item.attachment_path) {
            const { data: signed } = await admin.storage.from("backlink-submissions")
              .createSignedUrl(item.attachment_path, 10 * 60);
            attachment_url = signed?.signedUrl || null;
          }
          return { ...item, attachment_url };
        }));
        return NextResponse.json({ listings, admin: true }, { headers: { "Cache-Control": "no-store" } });
      } catch { /* Return public records for non-admin sessions. */ }
    }
    const { data, error } = await publicClient().from("public_backlink_submissions")
      .select("id,source_url,target_url,anchor_text,backlink_category,backlink_type,created_at")
      .in("status", ["approved", "published"]).order("created_at", { ascending: false }).limit(500);
    if (error) throw error;
    return NextResponse.json({ listings: data || [] }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=60" } });
  } catch (cause) {
    return NextResponse.json({ error: cause instanceof Error ? cause.message : "Could not load listings." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return NextResponse.json({ error: "Sign in before submitting a backlink." }, { status: 401 });
    const client = publicClient();
    const { data: { user }, error: authError } = await client.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "Your session is invalid. Sign in again." }, { status: 401 });
    const body = await request.json();
    const source_url = validUrl(body.sourceUrl);
    const target_url = validUrl(body.targetUrl);
    const anchor_text = typeof body.anchorText === "string" ? body.anchorText.trim().slice(0, 300) || null : null;
    const backlinkType = getBacklinkType(body.backlinkType);
    if (!backlinkType) return NextResponse.json({ error: "Choose one of the 60 supported backlink types." }, { status: 400 });
    if (body.privacyConsent !== true) return NextResponse.json({ error: "Please accept the submission privacy notice." }, { status: 400 });
    const formConfig = getBacklinkFormConfig(backlinkType);
    const rawFields = body.submissionData && typeof body.submissionData === "object" && !Array.isArray(body.submissionData) ? body.submissionData as Record<string, unknown> : {};
    const submission_data: Record<string, string> = {};
    for (const field of formConfig.fields) {
      const raw = rawFields[field.key];
      let value = typeof raw === "string" ? raw.trim().slice(0, field.type === "textarea" ? 2000 : 500) : "";
      if (field.required && !value) return NextResponse.json({ error: field.label + " is required." }, { status: 400 });
      if (field.key === "username" && /profile|account/i.test(backlinkType.label)) {
        value = value.replace(/^@+/, "").toLowerCase();
        if (!/^[a-z0-9][a-z0-9._-]{1,29}$/.test(value)) {
          return NextResponse.json({ error: "Username must be 2–30 characters and use letters, numbers, dots, underscores or hyphens." }, { status: 400 });
        }
      }
      if (field.type === "url" && value) {
        try {
          const parsed = new URL(value);
          if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
          submission_data[field.key] = parsed.toString();
        } catch {
          return NextResponse.json({ error: "Enter a valid public URL for " + field.label + "." }, { status: 400 });
        }
      } else if (value) {
        submission_data[field.key] = value;
      }
    }
    const submission_content = cleanRichHtml(body.content).trim();
    const content_css = cleanCss(body.contentCss);
    const words = countWords(submission_content.replace(/<[^>]*>/g, " "));
    if (words > backlinkType.maxWords) return NextResponse.json({ error: backlinkType.label + " allows up to " + backlinkType.maxWords + " words." }, { status: 400 });
    if (backlinkType.contentRequired && !submission_content) return NextResponse.json({ error: backlinkType.contentLabel + " is required for this backlink type." }, { status: 400 });
    if (submission_content.length > Math.max(2000, backlinkType.maxWords * 30)) return NextResponse.json({ error: "Submission content is too long." }, { status: 400 });
    const attachment = body.attachment && typeof body.attachment === "object" ? body.attachment as Record<string, unknown> : null;
    let attachment_path: string | null = null;
    let attachment_name: string | null = null;
    let attachment_size_bytes: number | null = null;
    let attachment_mime: string | null = null;
    if (attachment) {
      const path = typeof attachment.path === "string" ? attachment.path : "";
      const size = Number(attachment.size);
      const name = typeof attachment.name === "string" ? attachment.name.slice(0, 120) : "";
      const mime = typeof attachment.mime === "string" ? attachment.mime.slice(0, 120) : "";
      const allowedMime: Record<string, string[]> = {
        pdf: ["application/pdf"],
        presentation: ["application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
        document: ["application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
        image: ["image/jpeg", "image/png", "image/webp"],
        video: ["video/mp4", "video/webm"],
        audio: ["audio/mpeg", "audio/mp4", "audio/ogg", "audio/wav"],
      };
      const maximum = formConfig.maxFileBytes;
      if (!path.startsWith(user.id + "/") || !name || !Number.isFinite(size) || size < 1 || size > maximum) {
        return NextResponse.json({ error: "Attachment must belong to your account and be no larger than " + Math.round(maximum / 1024) + " KB." }, { status: 400 });
      }
      if (!formConfig.fileKind || !allowedMime[formConfig.fileKind]?.includes(mime)) {
        return NextResponse.json({ error: "This file type is not accepted for the selected backlink submission." }, { status: 400 });
      }
      attachment_path = path; attachment_name = name; attachment_size_bytes = size; attachment_mime = mime;
    }
    const external_media_url = typeof body.externalMediaUrl === "string" && body.externalMediaUrl.trim() ? validUrl(body.externalMediaUrl) : null;
    if (formConfig.fileRequired && !attachment_path && !external_media_url) {
      return NextResponse.json({ error: "Upload the required " + formConfig.fileLabel.toLowerCase() + " or provide its public URL." }, { status: 400 });
    }
    const { data, error } = await client.from("public_backlink_submissions").insert({
      user_id: user.id, source_url, target_url, anchor_text,
      backlink_category: backlinkType.category, backlink_type: backlinkType.id,
      submission_content: submission_content || null, content_css: content_css || null, submission_data, attachment_path, attachment_name, attachment_size_bytes, attachment_mime, external_media_url, privacy_consent: true, privacy_consent_at: new Date().toISOString(), privacy_notice_version: "2026-12-07-v2",
    }).select("id,status").single();
    if (error) {
      if (error.code === "23505") return NextResponse.json({ error: "This backlink was already submitted." }, { status: 409 });
      throw error;
    }
    return NextResponse.json({ submission: data }, { status: 201 });
  } catch (cause) {
    return NextResponse.json({ error: cause instanceof Error ? cause.message : "Submission failed." }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { admin, email } = await adminContext(request);
    const body = await request.json();
    const allowed = ["approved", "published", "removed", "rejected", "trashed"];
    if (typeof body.id !== "string" || !allowed.includes(body.status)) return NextResponse.json({ error: "A submission ID and valid moderation status are required." }, { status: 400 });
    const { data: current, error: readError } = await admin.from("public_backlink_submissions").select("id,status,source_url,target_url").eq("id", body.id).single();
    if (readError || !current) return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    const { data, error } = await admin.from("public_backlink_submissions").update({
      status: body.status, admin_note: typeof body.note === "string" ? body.note.slice(0, 500) : null, reviewed_at: new Date().toISOString(),
    }).eq("id", body.id).select("id,status").single();
    if (error) throw error;
    const action = body.status === "approved" && current.status === "removed" ? "restored" : body.status === "approved" && current.status === "published" ? "unpublished" : body.status;
    const { error: auditError } = await admin.from("backlink_moderation_audit").insert({
      submission_id: body.id, admin_email: email, action, previous_status: current.status, new_status: body.status,
      source_url: current.source_url, target_url: current.target_url,
    });
    if (auditError) throw auditError;
    return NextResponse.json({ submission: data, sitemapEligible: body.status === "published" });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Moderation action failed.";
    return NextResponse.json({ error: message }, { status: message === "Administrator access denied." ? 403 : message === "Admin sign-in required." ? 401 : 400 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { admin, email } = await adminContext(request);
    const body = await request.json();
    if (typeof body.id !== "string") return NextResponse.json({ error: "Submission ID is required." }, { status: 400 });
    const { data: current, error: readError } = await admin.from("public_backlink_submissions").select("id,status,source_url,target_url").eq("id", body.id).single();
    if (readError || !current) return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    const { error: auditError } = await admin.from("backlink_moderation_audit").insert({
      submission_id: body.id, admin_email: email, action: "permanently_deleted", previous_status: current.status, new_status: null,
      source_url: current.source_url, target_url: current.target_url,
    });
    if (auditError) throw auditError;
    const { error } = await admin.from("public_backlink_submissions").delete().eq("id", body.id);
    if (error) throw error;
    return NextResponse.json({ deleted: true, id: body.id });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Permanent delete failed.";
    return NextResponse.json({ error: message }, { status: message === "Administrator access denied." ? 403 : message === "Admin sign-in required." ? 401 : 400 });
  }
}
