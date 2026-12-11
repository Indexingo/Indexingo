import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function createRequestSupabaseClient(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) {
    return { client: null, user: null, token: "", error: "Sign-in required.", status: 401 };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return { client: null, user: null, token, error: "Authentication service is not configured.", status: 503 };
  }

  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    return { client: null, user: null, token, error: "Your session is invalid or expired. Please sign in again.", status: 401 };
  }
  return { client, user: data.user, token, error: "", status: 200 };
}
