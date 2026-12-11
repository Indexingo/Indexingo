import { NextRequest, NextResponse } from "next/server";
import { createRequestSupabaseClient } from "@/lib/supabase/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await createRequestSupabaseClient(request);
  if (!auth.client || !auth.user) return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });

  const [customers, subscriptions, invoices] = await Promise.all([
    auth.client.from("billing_customers").select("user_id,provider,provider_customer_id,created_at,updated_at").order("created_at", { ascending: false }),
    auth.client.from("billing_subscriptions").select("id,user_id,provider_subscription_id,plan_code,status,current_period_start,current_period_end,cancel_at_period_end,created_at,updated_at").order("created_at", { ascending: false }),
    auth.client.from("billing_invoices").select("id,user_id,provider,provider_invoice_id,invoice_number,currency,subtotal_amount,tax_amount,total_amount,status,hosted_invoice_url,pdf_url,period_start,period_end,due_at,paid_at,created_at").order("created_at", { ascending: false }),
  ]);
  if (customers.error || subscriptions.error || invoices.error) return NextResponse.json({ error: "Could not load billing records." }, { status: 500 });
  return NextResponse.json({
    customers: customers.data || [],
    subscriptions: subscriptions.data || [],
    invoices: invoices.data || [],
    billingProviderConfigured: (customers.data || []).some((customer) => customer.provider !== "unconfigured"),
  }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
