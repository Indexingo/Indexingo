import { NextResponse } from "next/server";
import { gscCookieName } from "@/lib/gsc";
export async function POST() {
  const response = NextResponse.json({ disconnected: true });
  response.cookies.set(gscCookieName, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
