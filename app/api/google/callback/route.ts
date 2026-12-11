import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { encryptRefreshToken, verifyOAuthState, gscCookieName, gscStateCookieName } from "@/lib/gsc";

export const runtime = "nodejs";

function workspaceRedirect(request: NextRequest, status: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const url = new URL("/workspace", base);
  url.searchParams.set("gsc", status);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state") || "";
  const error = request.nextUrl.searchParams.get("error");
  const jar = await cookies();
  const savedState = jar.get(gscStateCookieName)?.value;
  jar.delete(gscStateCookieName);
  if (error || !code || !verifyOAuthState(state, savedState)) return workspaceRedirect(request, "error");

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  if (!clientId || !clientSecret) return workspaceRedirect(request, "config");

  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code, client_id: clientId, client_secret: clientSecret,
        redirect_uri: new URL("/api/google/callback", appUrl).toString(),
        grant_type: "authorization_code"
      }),
      cache: "no-store"
    });
    const data = await response.json();
    if (!response.ok || !data.refresh_token) return workspaceRedirect(request, "token-error");
    const redirect = workspaceRedirect(request, "connected");
    redirect.cookies.set(gscCookieName, encryptRefreshToken(data.refresh_token), {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30
    });
    return redirect;
  } catch {
    return workspaceRedirect(request, "error");
  }
}
