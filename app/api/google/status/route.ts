import { NextResponse } from "next/server";
import { getRefreshToken } from "@/lib/gsc";
export const runtime = "nodejs";
export async function GET() {
  try { return NextResponse.json({ connected: Boolean(await getRefreshToken()) }); }
  catch { return NextResponse.json({ connected: false }); }
}
