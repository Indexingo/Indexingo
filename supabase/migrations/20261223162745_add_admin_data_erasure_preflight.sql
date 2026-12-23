create or replace function public.admin_data_erasure_preflight(p_user_id uuid)
returns table (
  record_group text,
  record_count bigint,
  deletion_blocker boolean,
  handling_note text
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not public.is_indexingo_owner_or_admin() then
    raise exception 'Owner or administrator access required' using errcode = '42501';
  end if;
  if p_user_id is null then
    raise exception 'A user ID is required';
  end if;

  return query
  select 'Account profile'::text, count(*)::bigint, false, 'Personal profile data; assess for erasure or anonymisation.'::text
    from public.profiles where id = p_user_id
  union all
  select 'Private profile details', count(*)::bigint, false, 'Private contact/address fields; assess for erasure.'::text
    from public.profile_private_details where user_id = p_user_id
  union all
  select 'SEO workspace and saved data', count(*)::bigint, false, 'Includes owned sites, audits, audit results and saved audits.'::text
    from (
      select id from public.user_sites where user_id = p_user_id
      union all select id from public.audit_runs where user_id = p_user_id
      union all select id from public.audit_results where user_id = p_user_id
      union all select id from public.saved_audits where user_id = p_user_id
    ) owned_workspace
  union all
  select 'Backlink and indexing data', count(*)::bigint, false, 'Includes submissions, monitoring, GSC checks and IndexNow batches.'::text
    from (
      select id from public.backlink_submissions where user_id = p_user_id
      union all select id from public.backlink_monitors where user_id = p_user_id
      union all select id from public.gsc_inspections where user_id = p_user_id
      union all select id from public.indexnow_submission_batches where user_id = p_user_id
      union all select id from public.public_backlink_submissions where user_id = p_user_id
    ) owned_backlinks
  union all
  select 'Publishing data', count(*)::bigint, false, 'Includes submissions, assets, authored pages and comments; public content needs a retention decision.'::text
    from (
      select id from public.publishing_submissions where user_id = p_user_id
      union all select id from public.publishing_assets where user_id = p_user_id
      union all select id from public.published_pages where author_user_id = p_user_id
      union all select id from public.published_page_comments where user_id = p_user_id
    ) owned_publishing
  union all
  select 'Billing invoices', count(*)::bigint, true, 'RESTRICT foreign key: retain/anonymise only under a counsel-approved financial-record policy.'::text
    from public.billing_invoices where user_id = p_user_id
  union all
  select 'Platform audit actor references', count(*)::bigint, true, 'RESTRICT foreign key: preserve audit integrity; define anonymisation/retention before deletion.'::text
    from public.platform_audit_logs where actor_id = p_user_id
  union all
  select 'Publishing audit actor references', count(*)::bigint, true, 'RESTRICT foreign key: preserve audit integrity; define anonymisation/retention before deletion.'::text
    from public.publishing_audit_logs where actor_id = p_user_id
  union all
  select 'Published page authorship references', count(*)::bigint, true, 'RESTRICT foreign key: decide whether published content is removed or retained with an anonymised author.'::text
    from public.published_pages where author_user_id = p_user_id
  union all
  select 'Administrator creator references', count(*)::bigint, true, 'RESTRICT foreign key: transfer or preserve administrative provenance before deletion.'::text
    from public.admin_memberships where created_by = p_user_id
  union all
  select 'Backlink moderation reviewer references', count(*)::bigint, true, 'RESTRICT foreign key: preserve reviewer/deletion provenance before deletion.'::text
    from public.backlink_submissions where reviewed_by = p_user_id or deleted_by = p_user_id
  union all
  select 'Publishing reviewer references', count(*)::bigint, true, 'RESTRICT foreign key: preserve reviewer provenance before deletion.'::text
    from public.publishing_submissions where reviewed_by = p_user_id
  union all
  select 'Published comment reviewer references', count(*)::bigint, true, 'RESTRICT foreign key: preserve moderation provenance before deletion.'::text
    from public.published_page_comments where reviewed_by = p_user_id
  union all
  select 'Privacy request reviewer references', count(*)::bigint, true, 'RESTRICT foreign key: preserve privacy-request review provenance before deletion.'::text
    from public.data_principal_requests where reviewed_by = p_user_id
  union all
  select 'SCIM identity references', count(*)::bigint, true, 'RESTRICT foreign key: review identity provisioning records before deletion.'::text
    from auth.scim_users where user_id = p_user_id;
end;
$$;

revoke all on function public.admin_data_erasure_preflight(uuid) from public, anon;
grant execute on function public.admin_data_erasure_preflight(uuid) to authenticated;
