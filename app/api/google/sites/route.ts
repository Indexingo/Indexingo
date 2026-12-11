import { NextResponse } from "next/server";
import { getSearchConsoleSites } from "@/lib/gsc";
export const runtime = "nodejs";
export async function GET() {
  try { return NextResponse.json({ sites: await getSearchConsoleSites() }); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to load Search Console properties." }, { status: 401 }); }
}
