import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { makeOAuthState, gscStateCookieName } from "@/lib/gsc";

export const runtime = "nodejs";

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET || !appUrl || !process.env.INDEXINGO_SESSION_SECRET) {
    return NextResponse.json({
      error: "Google Search Console connection is not configured yet.",
      required: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "INDEXINGO_SESSION_SECRET", "NEXT_PUBLIC_APP_URL"]
    }, { status: 503 });
  }
  try {
    const { nonce, cookieValue } = makeOAuthState();
    const redirectUri = new URL("/api/google/callback", appUrl).toString();
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "https://www.googleapis.com/auth/webmasters.readonly",
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      state: nonce
    }).toString();
    const jar = await cookies();
    jar.set(gscStateCookieName, cookieValue, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", path: "/", maxAge: 600
    });
    return NextResponse.redirect(url);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to start Google OAuth." }, { status: 500 });
  }
}
