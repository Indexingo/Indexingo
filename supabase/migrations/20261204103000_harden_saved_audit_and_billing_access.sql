-- Tighten ownership checks for saved audits and allow members to read only their own billing customer record.
drop policy if exists "Users rename own saved audits" on public.saved_audits;
create policy "Users rename own saved audits"
  on public.saved_audits for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.audit_runs r
      where r.id = saved_audits.audit_run_id and r.user_id = (select auth.uid())
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.audit_runs r
      where r.id = saved_audits.audit_run_id and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users view own billing customer" on public.billing_customers;
create policy "Users view own billing customer"
  on public.billing_customers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_indexingo_admin()));
