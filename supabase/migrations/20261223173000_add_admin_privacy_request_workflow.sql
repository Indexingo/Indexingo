-- Secure admin review workflow for member privacy requests.
alter table public.data_principal_requests
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists internal_note text;

alter table public.data_principal_requests
  drop constraint if exists data_principal_requests_internal_note_length_check;
alter table public.data_principal_requests
  add constraint data_principal_requests_internal_note_length_check
  check (internal_note is null or char_length(internal_note) <= 1000);

create or replace function public.admin_list_data_principal_requests(p_limit integer default 100)
returns table (
  id uuid,
  user_id uuid,
  email text,
  request_type text,
  details text,
  status text,
  created_at timestamptz,
  reviewed_at timestamptz,
  internal_note text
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

  return query
    select r.id, r.user_id, u.email::text, r.request_type, r.details,
           r.status, r.created_at, r.reviewed_at, r.internal_note
      from public.data_principal_requests r
      join auth.users u on u.id = r.user_id
     order by r.created_at desc
     limit greatest(1, least(coalesce(p_limit, 100), 500));
end;
$$;

create or replace function public.admin_update_data_principal_request(
  p_request_id uuid,
  p_status text,
  p_internal_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor uuid := auth.uid();
  v_status text := lower(trim(coalesce(p_status, '')));
  v_user uuid;
begin
  if v_actor is null or not public.is_indexingo_owner_or_admin() then
    raise exception 'Owner or administrator access required' using errcode = '42501';
  end if;

  if v_status not in ('in_review', 'completed', 'declined') then
    raise exception 'Invalid privacy request status';
  end if;
  if char_length(coalesce(p_internal_note, '')) > 1000 then
    raise exception 'Internal note exceeds 1,000 characters';
  end if;

  update public.data_principal_requests
     set status = v_status,
         internal_note = nullif(btrim(coalesce(p_internal_note, '')), ''),
         reviewed_by = v_actor,
         reviewed_at = now(),
         updated_at = now()
   where id = p_request_id
   returning user_id into v_user;

  if not found then
    raise exception 'Privacy request not found';
  end if;

  insert into public.platform_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (
    v_actor,
    'privacy_request.' || v_status,
    'data_principal_request',
    p_request_id::text,
    jsonb_build_object('status', v_status, 'member_user_id', v_user)
  );

  return jsonb_build_object('success', true, 'request_id', p_request_id, 'status', v_status);
end;
$$;

revoke all on function public.admin_list_data_principal_requests(integer) from public, anon;
grant execute on function public.admin_list_data_principal_requests(integer) to authenticated;

revoke all on function public.admin_update_data_principal_request(uuid, text, text) from public, anon;
grant execute on function public.admin_update_data_principal_request(uuid, text, text) to authenticated;
