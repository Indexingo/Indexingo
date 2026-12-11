-- Indexingo: complete saved audits, billing records, and audited platform settings.
-- Additive only: preserves all existing application and user data.

create table if not exists public.saved_audits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  audit_run_id uuid not null references public.audit_runs(id) on delete cascade,
  title text not null default 'Saved audit' check (char_length(title) between 1 and 160),
  created_at timestamptz not null default now(),
  unique (user_id, audit_run_id)
);

create index if not exists saved_audits_user_created_idx
  on public.saved_audits (user_id, created_at desc);

alter table public.saved_audits enable row level security;
revoke all on public.saved_audits from anon;
grant select, insert, update, delete on public.saved_audits to authenticated;

drop policy if exists "Users view own saved audits" on public.saved_audits;
create policy "Users view own saved audits"
  on public.saved_audits for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.audit_runs r
      where r.id = saved_audits.audit_run_id and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users save own audit runs" on public.saved_audits;
create policy "Users save own audit runs"
  on public.saved_audits for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.audit_runs r
      where r.id = saved_audits.audit_run_id and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users rename own saved audits" on public.saved_audits;
create policy "Users rename own saved audits"
  on public.saved_audits for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users unsave own audits" on public.saved_audits;
create policy "Users unsave own audits"
  on public.saved_audits for delete to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.billing_invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  provider text not null check (char_length(provider) between 1 and 40),
  provider_invoice_id text,
  invoice_number text,
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  subtotal_amount bigint not null default 0 check (subtotal_amount >= 0),
  tax_amount bigint not null default 0 check (tax_amount >= 0),
  total_amount bigint not null default 0 check (total_amount >= 0),
  status text not null default 'draft'
    check (status in ('draft','open','paid','void','uncollectible','refunded')),
  hosted_invoice_url text,
  pdf_url text,
  period_start timestamptz,
  period_end timestamptz,
  due_at timestamptz,
  paid_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_invoice_id)
);

create index if not exists billing_invoices_user_created_idx
  on public.billing_invoices (user_id, created_at desc);
create index if not exists billing_invoices_status_idx
  on public.billing_invoices (status, created_at desc);

alter table public.billing_invoices enable row level security;
revoke all on public.billing_invoices from anon;
grant select on public.billing_invoices to authenticated;
grant all on public.billing_invoices to service_role;

drop policy if exists "Users view own billing invoices" on public.billing_invoices;
create policy "Users view own billing invoices"
  on public.billing_invoices for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_indexingo_admin()));

drop policy if exists "Admins manage billing invoices" on public.billing_invoices;
create policy "Admins manage billing invoices"
  on public.billing_invoices for all to authenticated
  using ((select public.is_indexingo_admin()))
  with check ((select public.is_indexingo_admin()));

create table if not exists public.billing_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (char_length(provider) between 1 and 40),
  provider_event_id text not null,
  event_type text not null check (char_length(event_type) between 1 and 160),
  payload jsonb not null default '{}'::jsonb,
  processing_status text not null default 'received'
    check (processing_status in ('received','processing','processed','failed','ignored')),
  attempts integer not null default 0 check (attempts >= 0),
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  last_error text,
  unique (provider, provider_event_id)
);

create index if not exists billing_webhook_events_status_idx
  on public.billing_webhook_events (processing_status, received_at);
alter table public.billing_webhook_events enable row level security;
revoke all on public.billing_webhook_events from anon, authenticated;
grant all on public.billing_webhook_events to service_role;

-- Customers can inspect their own billing profile and subscription; writes remain
-- restricted to trusted billing/admin workflows.
drop policy if exists "Users view own billing customer" on public.billing_customers;
create policy "Users view own billing customer"
  on public.billing_customers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_indexingo_admin()));

drop policy if exists "Users view own billing subscription" on public.billing_subscriptions;
create policy "Users view own billing subscription"
  on public.billing_subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_indexingo_admin()));

-- Keep a metadata-only audit trail for settings changes; never copy setting values
-- because settings may later contain credentials or other sensitive configuration.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.audit_site_settings_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor uuid := auth.uid();
  v_key text;
  v_action text;
begin
  if tg_op = 'DELETE' then
    v_key := old.key;
    v_action := 'platform_setting.deleted';
  elsif tg_op = 'INSERT' then
    v_key := new.key;
    v_action := 'platform_setting.created';
  else
    v_key := new.key;
    v_action := 'platform_setting.updated';
  end if;

  insert into public.platform_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (
    v_actor,
    v_action,
    'site_setting',
    v_key,
    jsonb_build_object('operation', tg_op)
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function private.audit_site_settings_change() from public, anon, authenticated;

drop trigger if exists audit_site_settings_change on public.site_settings;
create trigger audit_site_settings_change
  after insert or update or delete on public.site_settings
  for each row execute function private.audit_site_settings_change();

-- Ensure invoice timestamps stay current on updates.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.set_updated_at() from public, anon, authenticated;

drop trigger if exists billing_invoices_set_updated_at on public.billing_invoices;
create trigger billing_invoices_set_updated_at
  before update on public.billing_invoices
  for each row execute function private.set_updated_at();

drop trigger if exists billing_customers_set_updated_at on public.billing_customers;
create trigger billing_customers_set_updated_at
  before update on public.billing_customers
  for each row execute function private.set_updated_at();

drop trigger if exists billing_subscriptions_set_updated_at on public.billing_subscriptions;
create trigger billing_subscriptions_set_updated_at
  before update on public.billing_subscriptions
  for each row execute function private.set_updated_at();
