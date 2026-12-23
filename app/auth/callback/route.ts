import { NextRequest, NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function authRedirect(url: URL) {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/workspace";
  return value;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  const error = request.nextUrl.searchParams.get("error_description") || request.nextUrl.searchParams.get("error");
  if (error || !code) {
    const url = new URL("/account", request.nextUrl.origin);
    url.searchParams.set("authError", error ? "provider_auth_failed" : "missing_code");
    return authRedirect(url);
  }
  try {
    const supabase = await createServerSupabaseClient();
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      const url = new URL("/account", request.nextUrl.origin);
      url.searchParams.set("authError", "callback_failed");
      return authRedirect(url);
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      const url = new URL("/account", request.nextUrl.origin);
      url.searchParams.set("authError", "callback_failed");
      return authRedirect(url);
    }

    const termsVersion = request.nextUrl.searchParams.get("terms_version");
    const privacyVersion = request.nextUrl.searchParams.get("privacy_notice_version");
    if (termsVersion || privacyVersion) {
      if (termsVersion !== "2026-12-08" || privacyVersion !== "2026-12-08") {
        await supabase.auth.signOut({ scope: "local" });
        const url = new URL("/account", request.nextUrl.origin);
        url.searchParams.set("authError", "consent_version_invalid");
        return authRedirect(url);
      }
      const { error: consentError } = await supabase.from("account_consent_events").insert([
        { user_id: user.id, purpose: "terms_of_service", notice_version: termsVersion, source: "google_oauth" },
        { user_id: user.id, purpose: "privacy_notice_acknowledgement", notice_version: privacyVersion, source: "google_oauth" },
      ]);
      if (consentError && consentError.code !== "23505") {
        await supabase.auth.signOut({ scope: "local" });
        const url = new URL("/account", request.nextUrl.origin);
        url.searchParams.set("authError", "consent_recording_failed");
        return authRedirect(url);
      }
    }

    const adminEmails = (process.env.INDEXINGO_ADMIN_EMAILS || "").split(",").map((value) => value.trim().toLowerCase()).filter(Boolean);
    if (user?.email && adminEmails.includes(user.email.trim().toLowerCase())) {
      await supabase.auth.signOut({ scope: "global" });
      return authRedirect(new URL("/admin/login?notice=admin_login_required", request.nextUrl.origin));
    }
    return authRedirect(new URL(next, request.nextUrl.origin));
  } catch {
    const url = new URL("/account", request.nextUrl.origin);
    url.searchParams.set("authError", "callback_failed");
    return authRedirect(url);
  }
}
