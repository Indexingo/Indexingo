-- Indexingo account profile lifecycle and audited admin RPCs.
-- Additive and idempotent: preserves public-profile visibility and private member data.

alter table public.profiles enable row level security;

-- Keep one authenticated SELECT policy and one authenticated UPDATE policy.
-- Public anonymous reads are limited to profiles explicitly marked public.
drop policy if exists "Public can view public profiles" on public.profiles;
create policy "Public can view public profiles"
  on public.profiles for select to anon
  using (is_public = true);

drop policy if exists "Users and admins can view profiles" on public.profiles;
create policy "Users and admins can view profiles"
  on public.profiles for select to authenticated
  using (is_public = true or (select auth.uid()) = id or (select public.is_indexingo_admin()));

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Admins can approve public profiles" on public.profiles;
drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Members and admins can update profiles" on public.profiles;
create policy "Members and admins can update profiles"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id or (select public.is_indexingo_admin()))
  with check ((select auth.uid()) = id or (select public.is_indexingo_admin()));

grant select on public.profiles to authenticated;
grant insert (id, full_name, username, bio, website, avatar_url, location, is_public, social_links, updated_at)
  on public.profiles to authenticated;
grant update (full_name, username, bio, website, avatar_url, location, is_public, social_links, updated_at)
  on public.profiles to authenticated;
grant select on public.profiles to anon;

create or replace function public.handle_indexingo_user_profile()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_name text;
  v_username text;
begin
  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Indexingo member'
  );
  v_username := nullif(lower(btrim(new.raw_user_meta_data ->> 'username')), '');
  if v_username !~ '^[a-z0-9][a-z0-9_]{2,29}$' then
    v_username := null;
  end if;

  insert into public.profiles (id, full_name, username)
  values (new.id, v_name, v_username)
  on conflict (id) do update
    set full_name = coalesce(nullif(public.profiles.full_name, ''), excluded.full_name),
        username = coalesce(public.profiles.username, excluded.username);
  return new;
end;
$$;
revoke all on function public.handle_indexingo_user_profile() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_indexingo_profile on auth.users;
create trigger on_auth_user_created_indexingo_profile
  after insert on auth.users
  for each row execute function public.handle_indexingo_user_profile();

insert into public.profiles (id, full_name)
select u.id,
       coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
                nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
                'Indexingo member')
from auth.users u
on conflict (id) do nothing;

create or replace function public.is_indexingo_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select case
    when p_username is null or lower(btrim(p_username)) !~ '^[a-z0-9][a-z0-9_]{2,29}$' then false
    when lower(btrim(p_username)) = any (array[
      'api','account','admin','about','backlinks','backlink-listings','backlink-submit',
      'contact','faq','indexing-guide','indexnow','integrations','privacy','robots',
      'services','site-map','terms','u','workspace','login','signup','settings','help',
      'support','search','create','dashboard','profile','root','administrator',
      'favicon.ico','sitemap.xml','robots.txt'
    ]) then false
    else not exists (
      select 1 from public.profiles p
      where lower(p.username) = lower(btrim(p_username))
    )
  end;
$$;
revoke all on function public.is_indexingo_username_available(text) from public;
grant execute on function public.is_indexingo_username_available(text) to anon, authenticated;

create or replace function public.admin_list_profiles(p_limit integer default 500)
returns table (
  id uuid,
  username text,
  full_name text,
  website text,
  is_public boolean,
  updated_at timestamptz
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
    select p.id, p.username, p.full_name, p.website, p.is_public, p.updated_at
    from public.profiles p
    order by p.updated_at desc nulls last
    limit greatest(1, least(coalesce(p_limit, 500), 1000));
end;
$$;
revoke all on function public.admin_list_profiles(integer) from public, anon;
grant execute on function public.admin_list_profiles(integer) to authenticated;

create or replace function public.admin_set_profile_visibility(p_profile_id uuid, p_is_public boolean)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_username text;
begin
  if auth.uid() is null or not public.is_indexingo_owner_or_admin() then
    raise exception 'Owner or administrator access required' using errcode = '42501';
  end if;
  update public.profiles
    set is_public = p_is_public, updated_at = now()
    where id = p_profile_id
    returning username into v_username;
  if not found then raise exception 'Profile not found'; end if;
  insert into public.platform_audit_logs(actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), case when p_is_public then 'profile.published' else 'profile.unpublished' end,
    'profile', p_profile_id::text, jsonb_build_object('username', v_username, 'is_public', p_is_public));
  return jsonb_build_object('success', true, 'username', v_username, 'is_public', p_is_public);
end;
$$;
revoke all on function public.admin_set_profile_visibility(uuid, boolean) from public, anon;
grant execute on function public.admin_set_profile_visibility(uuid, boolean) to authenticated;

create or replace function public.admin_list_site_settings()
returns table (key text, value jsonb, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not public.is_indexingo_owner_or_admin() then
    raise exception 'Owner or administrator access required' using errcode = '42501';
  end if;
  return query select s.key, s.value, s.updated_at
    from public.site_settings s order by s.key limit 500;
end;
$$;
revoke all on function public.admin_list_site_settings() from public, anon;
grant execute on function public.admin_list_site_settings() to authenticated;

create or replace function public.admin_upsert_site_setting(p_key text, p_value jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_setting public.site_settings%rowtype;
begin
  if auth.uid() is null or not public.is_indexingo_owner_or_admin() then
    raise exception 'Owner or administrator access required' using errcode = '42501';
  end if;
  if p_key is null or p_key !~ '^[a-z][a-z0-9_.-]{1,79}$' or p_value is null then
    raise exception 'Provide a valid setting key and JSON value';
  end if;
  insert into public.site_settings(key, value, updated_at)
    values (p_key, p_value, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()
    returning * into v_setting;
  return jsonb_build_object('key', v_setting.key, 'value', v_setting.value, 'updated_at', v_setting.updated_at);
end;
$$;
revoke all on function public.admin_upsert_site_setting(text, jsonb) from public, anon;
grant execute on function public.admin_upsert_site_setting(text, jsonb) to authenticated;

create or replace function public.admin_delete_site_setting(p_key text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if auth.uid() is null or not public.is_indexingo_owner_or_admin() then
    raise exception 'Owner or administrator access required' using errcode = '42501';
  end if;
  delete from public.site_settings where key = p_key;
  return found;
end;
$$;
revoke all on function public.admin_delete_site_setting(text) from public, anon;
grant execute on function public.admin_delete_site_setting(text) to authenticated;
