import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const configuredGtm = process.env.NEXT_PUBLIC_GTM_ID?.trim() || "GTM-MTTDSFH8";
  const configuredGa4 = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID?.trim() || "";
  const gtmId = /^GTM-[A-Z0-9]+$/.test(configuredGtm) ? configuredGtm : "";
  const ga4Id = /^G-[A-Z0-9]+$/.test(configuredGa4) ? configuredGa4 : "";

  return NextResponse.json({
    gtm: { configured: Boolean(gtmId), containerId: gtmId },
    ga4: { configured: Boolean(ga4Id), measurementId: ga4Id, delivery: gtmId ? "via-gtm" : "direct" },
  }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
