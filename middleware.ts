import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const pathname = request.nextUrl.pathname;
  const adminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const adminLoginPath = pathname === "/admin/login";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    if (adminPath && !adminLoginPath) { const target = request.nextUrl.clone(); target.pathname = "/admin/login"; target.searchParams.set("configuration", "required"); return NextResponse.redirect(target); }
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const protectedPath = pathname === "/account/security" || pathname === "/account/profile" || pathname.startsWith("/account/profile/") || pathname === "/account/privacy" || pathname.startsWith("/account/privacy/") || pathname === "/account/mfa";

  const mfaProtectedPath = protectedPath || pathname === "/workspace" || pathname.startsWith("/workspace/") || (adminPath && !adminLoginPath);
  if (user && mfaProtectedPath && pathname !== "/account/mfa") {
    const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (!assuranceError && assurance?.nextLevel === "aal2" && assurance.currentLevel !== "aal2") {
      const target = request.nextUrl.clone();
      target.pathname = "/account/mfa";
      target.searchParams.set("next", pathname + request.nextUrl.search);
      return NextResponse.redirect(target);
    }
  }

  if (protectedPath && !user) {
    const target = request.nextUrl.clone();
    target.pathname = "/account";
    target.searchParams.set("next", pathname);
    return NextResponse.redirect(target);
  }

  if (adminPath && !adminLoginPath) {
    if (!user) {
      const target = request.nextUrl.clone();
      target.pathname = "/admin/login";
      target.searchParams.set("next", pathname);
      return NextResponse.redirect(target);
    }
    const allowlist = (process.env.INDEXINGO_ADMIN_EMAILS || "")
      .split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
    const email = user.email?.trim().toLowerCase() || "";
    if (!email || !allowlist.includes(email)) {
      const target = request.nextUrl.clone();
      target.pathname = "/account";
      target.searchParams.set("admin", "unauthorized");
      return NextResponse.redirect(target);
    }
    const { data: allowed, error } = await supabase.rpc("is_indexingo_owner_or_admin");
    if (error || allowed !== true) {
      const target = request.nextUrl.clone();
      target.pathname = "/account";
      target.searchParams.set("admin", "unauthorized");
      return NextResponse.redirect(target);
    }
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
