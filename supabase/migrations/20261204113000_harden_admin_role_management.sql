-- Restrict sensitive account administration to active owners/admins.
create or replace function public.is_indexingo_owner_or_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select exists (
    select 1
    from public.admin_memberships m
    where m.user_id = (select auth.uid())
      and m.is_active = true
      and m.role in ('owner','admin')
  );
$$;
revoke all on function public.is_indexingo_owner_or_admin() from public, anon;
grant execute on function public.is_indexingo_owner_or_admin() to authenticated;

create or replace function public.admin_list_users(p_limit integer default 100)
returns table(
  user_id uuid,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  full_name text,
  role text,
  is_active boolean
)
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
begin
  if auth.uid() is null or not public.is_indexingo_owner_or_admin() then
    raise exception 'Owner or administrator access required' using errcode='42501';
  end if;
  return query
  select u.id, u.email::text, u.created_at, u.last_sign_in_at, p.full_name,
    coalesce(m.role,'user'), coalesce(m.is_active,true)
  from auth.users u
  left join public.profiles p on p.id=u.id
  left join public.admin_memberships m on m.user_id=u.id
  order by u.created_at desc
  limit greatest(1,least(coalesce(p_limit,100),200));
end;
$function$;

create or replace function public.admin_set_user_role(p_user_id uuid, p_role text, p_active boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_actor uuid := auth.uid();
  v_actor_role text;
  v_target_role text;
  v_role text := lower(trim(coalesce(p_role,'user')));
  v_target_active boolean;
  v_active_owner_count integer;
begin
  if v_actor is null or not public.is_indexingo_owner_or_admin() then
    raise exception 'Owner or administrator access required' using errcode='42501';
  end if;
  if v_role not in ('owner','admin','moderator','support','user') then
    raise exception 'Invalid role';
  end if;

  select role into v_actor_role from public.admin_memberships
    where user_id=v_actor and is_active=true;
  select role, is_active into v_target_role, v_target_active from public.admin_memberships
    where user_id=p_user_id;

  if v_actor_role='admin' and v_role='owner' then
    raise exception 'Only an owner can grant owner access';
  end if;
  if v_actor_role='admin' and v_target_role='owner' then
    raise exception 'Only an owner can modify another owner';
  end if;
  if p_user_id=v_actor and (not p_active or v_role not in ('owner','admin')) then
    raise exception 'You cannot remove or demote your own administrator access';
  end if;

  if v_target_role='owner' and (v_role <> 'owner' or not p_active) then
    select count(*) into v_active_owner_count from public.admin_memberships
      where role='owner' and is_active=true;
    if v_active_owner_count <= 1 then
      raise exception 'The last active owner cannot be demoted or disabled';
    end if;
  end if;

  if v_role='user' then
    delete from public.admin_memberships where user_id=p_user_id;
  else
    insert into public.admin_memberships(user_id,role,is_active,created_by)
    values(p_user_id,v_role,p_active,v_actor)
    on conflict(user_id) do update set role=excluded.role,is_active=excluded.is_active;
  end if;

  insert into public.platform_audit_logs(actor_id,action,entity_type,entity_id,details)
  values(v_actor,'user.role_updated','user',p_user_id::text,
    jsonb_build_object('old_role',coalesce(v_target_role,'user'),
      'old_is_active',coalesce(v_target_active,true),'new_role',v_role,'new_is_active',p_active));
  return jsonb_build_object('success',true,'user_id',p_user_id,'role',v_role,'is_active',p_active);
end;
$function$;

revoke all on function public.admin_list_users(integer) from public, anon;
grant execute on function public.admin_list_users(integer) to authenticated;
revoke all on function public.admin_set_user_role(uuid,text,boolean) from public, anon;
grant execute on function public.admin_set_user_role(uuid,text,boolean) to authenticated;
