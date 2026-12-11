-- Audit user-saved audit lifecycle and billing record changes without logging secrets or full payloads.
create or replace function private.audit_saved_audit_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor uuid := auth.uid();
  v_id text;
  v_action text;
  v_title text;
begin
  if tg_op = 'DELETE' then
    v_id := old.id::text;
    v_title := old.title;
    v_action := 'saved_audit.removed';
  elsif tg_op = 'INSERT' then
    v_id := new.id::text;
    v_title := new.title;
    v_action := 'saved_audit.created';
  else
    v_id := new.id::text;
    v_title := new.title;
    v_action := 'saved_audit.renamed';
  end if;
  insert into public.platform_audit_logs(actor_id,action,entity_type,entity_id,details)
  values(v_actor,v_action,'saved_audit',v_id,jsonb_build_object('title',v_title,'operation',tg_op));
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.audit_saved_audit_change() from public, anon, authenticated;
drop trigger if exists audit_saved_audit_change on public.saved_audits;
create trigger audit_saved_audit_change
  after insert or update or delete on public.saved_audits
  for each row execute function private.audit_saved_audit_change();

create or replace function private.audit_billing_record_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor uuid := auth.uid();
  v_id text;
  v_user_id uuid;
  v_action text;
  v_status text;
  v_provider text;
begin
  if tg_op='DELETE' then
    v_id := coalesce(to_jsonb(old)->>'id',to_jsonb(old)->>'user_id');
    v_user_id := nullif(to_jsonb(old)->>'user_id','')::uuid;
    v_status := to_jsonb(old)->>'status';
    v_provider := to_jsonb(old)->>'provider';
    v_action := 'billing.' || lower(tg_table_name) || '.deleted';
  else
    v_id := coalesce(to_jsonb(new)->>'id',to_jsonb(new)->>'user_id');
    v_user_id := nullif(to_jsonb(new)->>'user_id','')::uuid;
    v_status := to_jsonb(new)->>'status';
    v_provider := to_jsonb(new)->>'provider';
    v_action := 'billing.' || lower(tg_table_name) || case when tg_op='INSERT' then '.created' else '.updated' end;
  end if;
  insert into public.platform_audit_logs(actor_id,action,entity_type,entity_id,details)
  values(v_actor,v_action,'billing_record',v_id,
    jsonb_strip_nulls(jsonb_build_object('user_id',v_user_id,'status',v_status,'provider',v_provider,'operation',tg_op)));
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.audit_billing_record_change() from public, anon, authenticated;
drop trigger if exists audit_billing_customers_change on public.billing_customers;
create trigger audit_billing_customers_change
  after insert or update or delete on public.billing_customers
  for each row execute function private.audit_billing_record_change();
drop trigger if exists audit_billing_subscriptions_change on public.billing_subscriptions;
create trigger audit_billing_subscriptions_change
  after insert or update or delete on public.billing_subscriptions
  for each row execute function private.audit_billing_record_change();
drop trigger if exists audit_billing_invoices_change on public.billing_invoices;
create trigger audit_billing_invoices_change
  after insert or update or delete on public.billing_invoices
  for each row execute function private.audit_billing_record_change();
