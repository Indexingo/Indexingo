import { NextRequest, NextResponse } from "next/server";
import { createRequestSupabaseClient } from "@/lib/supabase/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ExportSpec = { table: string; ownerColumn: string };

const EXPORT_TABLES: ExportSpec[] = [
  { table: "profiles", ownerColumn: "id" },
  { table: "profile_private_details", ownerColumn: "user_id" },
  { table: "user_sites", ownerColumn: "user_id" },
  { table: "audit_runs", ownerColumn: "user_id" },
  { table: "audit_results", ownerColumn: "user_id" },
  { table: "saved_audits", ownerColumn: "user_id" },
  { table: "backlink_submissions", ownerColumn: "user_id" },
  { table: "backlink_monitors", ownerColumn: "user_id" },
  { table: "gsc_inspections", ownerColumn: "user_id" },
  { table: "indexnow_submission_batches", ownerColumn: "user_id" },
  { table: "public_backlink_submissions", ownerColumn: "user_id" },
  { table: "published_page_comments", ownerColumn: "user_id" },
  { table: "published_pages", ownerColumn: "author_user_id" },
  { table: "platform_audit_logs", ownerColumn: "actor_id" },
  { table: "publishing_audit_logs", ownerColumn: "actor_id" },
  { table: "publishing_submissions", ownerColumn: "user_id" },
  { table: "publishing_assets", ownerColumn: "user_id" },
  { table: "billing_customers", ownerColumn: "user_id" },
  { table: "billing_invoices", ownerColumn: "user_id" },
  { table: "billing_subscriptions", ownerColumn: "user_id" },
  { table: "user_notifications", ownerColumn: "user_id" },
  { table: "account_consent_events", ownerColumn: "user_id" },
  { table: "data_principal_requests", ownerColumn: "user_id" },
  { table: "account_sessions", ownerColumn: "user_id" },
];

export async function GET(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) {
    return NextResponse.json(
      { error: auth.error || "Sign-in required." },
      { status: auth.status || 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const exported: Record<string, unknown[]> = {};
  const warnings: string[] = [];

  for (const spec of EXPORT_TABLES) {
    const { data, error } = await auth.client
      .from(spec.table)
      .select("*")
      .eq(spec.ownerColumn, auth.user.id)
      .limit(5001);

    if (error) {
      warnings.push(spec.table + ": data is not available through the current account permissions.");
      continue;
    }
    const rows = data || [];
    if (rows.length > 5000) {
      exported[spec.table] = rows.slice(0, 5000);
      warnings.push(spec.table + ": export capped at 5,000 rows. Contact privacy support for a complete copy.");
    } else {
      exported[spec.table] = rows;
    }
  }

  const payload = {
    exportVersion: "1.0",
    product: "Indexingo",
    generatedAt: new Date().toISOString(),
    account: {
      id: auth.user.id,
      email: auth.user.email || null,
      createdAt: auth.user.created_at || null,
      lastSignInAt: auth.user.last_sign_in_at || null,
      userMetadata: auth.user.user_metadata || {},
    },
    data: exported,
    warnings,
    notes: [
      "This file contains account data returned by the Indexingo application under the current signed-in user's database permissions.",
      "Password hashes, access tokens, refresh tokens, authenticator secrets and private service credentials are never included.",
      "Some operational, security, third-party, retained or published records may require separate review and may not be included in this export.",
      "A warning for a table means the account export could not read it through the current permissions; contact privacy support for assistance.",
    ],
  };

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="indexingo-personal-data-' + date + '.json"',
      "Cache-Control": "no-store, max-age=0",
      "Pragma": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
